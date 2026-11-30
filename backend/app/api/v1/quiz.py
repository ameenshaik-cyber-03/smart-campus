"""
Quiz API – Module 2: AI Quiz Generator & Assessment.
Generates quizzes (MCQ, True/False, Short Answer), manages faculty review/publishing, and scores student attempts.
"""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, or_
from typing import List, Optional
from datetime import datetime, timezone
import json
import logging

from app.core.database import get_db
from app.core.exceptions import NotFoundException, ForbiddenException, BadRequestException
from app.models.models import (
    User, Quiz, Question, QuizAttempt, Course, UploadedDocument, DocumentChunk
)
from app.schemas.schemas import (
    GenerateQuizRequest, QuizResponse, QuestionResponse,
    SubmitQuizRequest, QuizAttemptResponse, MessageOut
)
from app.api.deps import get_current_user, require_faculty
from app.services.ai_service import ai_service

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("", response_model=List[QuizResponse])
async def list_quizzes(
    course_id: Optional[str] = None,
    status: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(Quiz)
    if current_user.role == "student":
        query = query.where(Quiz.status == "published")
    elif current_user.role == "faculty":
        query = query.where(
            or_(
                Quiz.generated_by == current_user.user_id,
                Quiz.status.in_(["pending_review", "published"])
            )
        )

    if course_id:
        query = query.where(Quiz.course_id == course_id)
    if status:
        query = query.where(Quiz.status == status)

    query = query.order_by(desc(Quiz.created_at))
    result = await db.execute(query)
    quizzes = result.scalars().all()

    # Eagerly load questions
    out = []
    for qz in quizzes:
        q_res = await db.execute(select(Question).where(Question.quiz_id == qz.quiz_id).order_by(Question.order_index))
        qz_dict = {
            "quiz_id": qz.quiz_id,
            "course_id": qz.course_id,
            "title": qz.title,
            "difficulty": qz.difficulty,
            "question_types": qz.question_types,
            "source_topic": qz.source_topic,
            "status": qz.status,
            "timer_minutes": qz.timer_minutes,
            "created_at": qz.created_at,
            "questions": q_res.scalars().all()
        }
        out.append(qz_dict)
    return out


@router.post("/generate", response_model=QuizResponse, status_code=201)
async def generate_quiz(
    req: GenerateQuizRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if not req.topic and not req.doc_id:
        raise BadRequestException("Either a topic or a document ID must be specified.")

    context_text = ""
    topic_name = req.topic or "Course Document Material"

    if req.doc_id:
        doc_res = await db.execute(select(UploadedDocument).where(UploadedDocument.doc_id == req.doc_id))
        doc = doc_res.scalar_one_or_none()
        if doc:
            topic_name = req.topic or f"Assessment on {doc.title}"
            chunks_res = await db.execute(
                select(DocumentChunk).where(DocumentChunk.doc_id == req.doc_id).limit(10)
            )
            chunks = chunks_res.scalars().all()
            context_text = "\n\n".join([c.content for c in chunks])

    questions_data = await ai_service.generate_quiz(
        topic=topic_name,
        question_types=req.question_types,
        count=req.num_questions,
        difficulty=req.difficulty,
        context_text=context_text
    )

    init_status = "published" if current_user.role in ["faculty", "admin"] else "draft"

    quiz = Quiz(
        course_id=req.course_id,
        generated_by=current_user.user_id,
        title=f"{topic_name} — Practice Quiz",
        difficulty=req.difficulty,
        question_types=",".join(req.question_types),
        source_topic=topic_name,
        status=init_status,
        timer_minutes=req.timer_minutes or 15
    )
    db.add(quiz)
    await db.flush()

    question_objects = []
    for idx, q in enumerate(questions_data, start=1):
        options_json = json.dumps(q.get("options", [])) if q.get("options") else None
        question_obj = Question(
            quiz_id=quiz.quiz_id,
            question_type=q.get("question_type", "mcq"),
            question_text=q.get("question_text", f"Question {idx}"),
            options=options_json,
            correct_answer=q.get("correct_answer", ""),
            explanation=q.get("explanation", ""),
            order_index=idx
        )
        db.add(question_obj)
        question_objects.append(question_obj)

    await db.commit()
    await db.refresh(quiz)

    return {
        "quiz_id": quiz.quiz_id,
        "course_id": quiz.course_id,
        "title": quiz.title,
        "difficulty": quiz.difficulty,
        "question_types": quiz.question_types,
        "source_topic": quiz.source_topic,
        "status": quiz.status,
        "timer_minutes": quiz.timer_minutes,
        "created_at": quiz.created_at,
        "questions": question_objects
    }


@router.get("/{quiz_id}", response_model=QuizResponse)
async def get_quiz(
    quiz_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    res = await db.execute(select(Quiz).where(Quiz.quiz_id == quiz_id))
    quiz = res.scalar_one_or_none()
    if not quiz:
        raise NotFoundException("Quiz not found.")

    if current_user.role == "student" and quiz.status != "published":
        raise ForbiddenException("This quiz is not yet published.")

    q_res = await db.execute(
        select(Question).where(Question.quiz_id == quiz_id).order_by(Question.order_index)
    )
    questions = q_res.scalars().all()

    return {
        "quiz_id": quiz.quiz_id,
        "course_id": quiz.course_id,
        "title": quiz.title,
        "difficulty": quiz.difficulty,
        "question_types": quiz.question_types,
        "source_topic": quiz.source_topic,
        "status": quiz.status,
        "timer_minutes": quiz.timer_minutes,
        "created_at": quiz.created_at,
        "questions": questions
    }


@router.post("/{quiz_id}/publish", response_model=QuizResponse)
async def publish_quiz(
    quiz_id: str,
    current_user: User = Depends(require_faculty),
    db: AsyncSession = Depends(get_db)
):
    res = await db.execute(select(Quiz).where(Quiz.quiz_id == quiz_id))
    quiz = res.scalar_one_or_none()
    if not quiz:
        raise NotFoundException("Quiz not found.")

    quiz.status = "published"
    await db.commit()
    await db.refresh(quiz)

    q_res = await db.execute(
        select(Question).where(Question.quiz_id == quiz_id).order_by(Question.order_index)
    )
    questions = q_res.scalars().all()

    return {
        "quiz_id": quiz.quiz_id,
        "course_id": quiz.course_id,
        "title": quiz.title,
        "difficulty": quiz.difficulty,
        "question_types": quiz.question_types,
        "source_topic": quiz.source_topic,
        "status": quiz.status,
        "timer_minutes": quiz.timer_minutes,
        "created_at": quiz.created_at,
        "questions": questions
    }


@router.post("/{quiz_id}/submit")
async def submit_quiz(
    quiz_id: str,
    req: SubmitQuizRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    res = await db.execute(select(Quiz).where(Quiz.quiz_id == quiz_id))
    quiz = res.scalar_one_or_none()
    if not quiz:
        raise NotFoundException("Quiz not found.")

    q_res = await db.execute(
        select(Question).where(Question.quiz_id == quiz_id).order_by(Question.order_index)
    )
    questions = q_res.scalars().all()
    if not questions:
        raise BadRequestException("No questions found for this quiz.")

    total_questions = len(questions)
    correct_count = 0
    feedback_breakdown = []

    for q in questions:
        student_ans = str(req.answers.get(q.question_id, "")).strip()
        expected = q.correct_answer.strip()
        
        is_correct = False
        if q.question_type in ["mcq", "true_false"]:
            is_correct = student_ans.lower() == expected.lower()
        else: # short answer
            # Keyword or similarity check
            is_correct = len(student_ans) > 5 and any(
                kw in student_ans.lower() for kw in expected.lower().split() if len(kw) > 4
            )

        if is_correct:
            correct_count += 1

        feedback_breakdown.append({
            "question_id": q.question_id,
            "question_text": q.question_text,
            "student_answer": student_ans,
            "correct_answer": q.correct_answer,
            "is_correct": is_correct,
            "explanation": q.explanation
        })

    score_pct = round((correct_count / total_questions) * 100, 1)

    attempt = QuizAttempt(
        quiz_id=quiz_id,
        student_id=current_user.user_id,
        score=score_pct,
        started_at=datetime.now(timezone.utc),
        submitted_at=datetime.now(timezone.utc),
        answers=json.dumps(req.answers)
    )
    db.add(attempt)
    await db.commit()
    await db.refresh(attempt)

    return {
        "attempt_id": attempt.attempt_id,
        "quiz_id": quiz_id,
        "score": score_pct,
        "correct_count": correct_count,
        "total_questions": total_questions,
        "feedback": feedback_breakdown
    }


@router.get("/{quiz_id}/attempts", response_model=List[QuizAttemptResponse])
async def list_quiz_attempts(
    quiz_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(QuizAttempt).where(QuizAttempt.quiz_id == quiz_id)
    if current_user.role == "student":
        query = query.where(QuizAttempt.student_id == current_user.user_id)
    query = query.order_by(desc(QuizAttempt.submitted_at))
    res = await db.execute(query)
    return res.scalars().all()


@router.delete("/{quiz_id}", response_model=MessageOut)
async def delete_quiz(
    quiz_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    res = await db.execute(select(Quiz).where(Quiz.quiz_id == quiz_id))
    quiz = res.scalar_one_or_none()
    if not quiz:
        raise NotFoundException("Quiz not found.")

    if quiz.generated_by != current_user.user_id and current_user.role not in ["faculty", "admin"]:
        raise ForbiddenException("Permission denied to delete this quiz.")

    await db.delete(quiz)
    await db.commit()
    return {"message": "Quiz deleted successfully."}
