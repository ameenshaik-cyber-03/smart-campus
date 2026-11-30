"""
Database Seeder – Populates initial departments, users, courses, RAG documents, and sample sessions.
Run via: python seed.py
"""
import asyncio
from datetime import datetime, timezone, timedelta
from sqlalchemy import select
from app.core.database import AsyncSessionLocal, engine, Base
from app.core.security import hash_password, generate_session_code
from app.models.models import (
    Department, AcademicTerm, User, Course, Enrollment,
    UploadedDocument, DocumentChunk, Quiz, Question,
    AttendanceSession, AttendanceRecord, GeneratedNote
)


async def seed():
    print("Initializing database tables...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as db:
        # Check if already seeded
        existing_admin = await db.scalar(
            select(User).where(User.institutional_email == "admin@smartcampus.edu")
        )
        if existing_admin:
            print("Database already contains seed data. Skipping.")
            return

        print("Seeding departments...")
        dept_cse = Department(name="Computer Science & Engineering", code="CSE")
        dept_aids = Department(name="Artificial Intelligence & Data Science", code="AIDS")
        dept_ece = Department(name="Electronics & Communication Engineering", code="ECE")
        db.add_all([dept_cse, dept_aids, dept_ece])
        await db.flush()

        print("Seeding academic term...")
        term = AcademicTerm(
            name="Fall 2026",
            start_date=datetime(2026, 8, 1, tzinfo=timezone.utc),
            end_date=datetime(2026, 12, 20, tzinfo=timezone.utc),
            is_active=True
        )
        db.add(term)
        await db.flush()

        print("Seeding core users...")
        # Admin
        admin = User(
            full_name="System Administrator",
            institutional_email="admin@smartcampus.edu",
            employee_student_id="EMP-ADM-001",
            department_id=dept_cse.dept_id,
            role="admin",
            password_hash=hash_password("Admin@12345"),
            is_active=True,
            is_email_verified=True
        )

        # Faculty
        faculty = User(
            full_name="Dr. Ananya Sharma",
            institutional_email="prof.sharma@smartcampus.edu",
            employee_student_id="FAC-CSE-012",
            department_id=dept_cse.dept_id,
            role="faculty",
            password_hash=hash_password("Faculty@12345"),
            is_active=True,
            is_email_verified=True
        )

        # Students
        student1 = User(
            full_name="Rahul Verma",
            institutional_email="student@smartcampus.edu",
            employee_student_id="CS2026-042",
            department_id=dept_cse.dept_id,
            role="student",
            password_hash=hash_password("Student@12345"),
            is_active=True,
            is_email_verified=True
        )

        student2 = User(
            full_name="Priya Patel",
            institutional_email="priya.patel@smartcampus.edu",
            employee_student_id="CS2026-043",
            department_id=dept_cse.dept_id,
            role="student",
            password_hash=hash_password("Student@12345"),
            is_active=True,
            is_email_verified=True
        )

        db.add_all([admin, faculty, student1, student2])
        await db.flush()

        print("Seeding courses...")
        c1 = Course(
            name="Generative AI & Autonomous Systems",
            code="CS401",
            dept_id=dept_cse.dept_id,
            term_id=term.term_id,
            faculty_id=faculty.user_id,
            description="Comprehensive study of large language models, retrieval-augmented generation (RAG), and deterministic autonomous workflows in campus engineering.",
            is_active=True
        )
        c2 = Course(
            name="Distributed Systems & Cloud Architecture",
            code="CS402",
            dept_id=dept_cse.dept_id,
            term_id=term.term_id,
            faculty_id=faculty.user_id,
            description="Scalable cloud architectures, event-driven microservices, and consensus algorithms.",
            is_active=True
        )
        db.add_all([c1, c2])
        await db.flush()

        print("Enrolling students...")
        e1 = Enrollment(course_id=c1.course_id, student_id=student1.user_id, status="enrolled")
        e2 = Enrollment(course_id=c1.course_id, student_id=student2.user_id, status="enrolled")
        e3 = Enrollment(course_id=c2.course_id, student_id=student1.user_id, status="enrolled")
        e4 = Enrollment(course_id=c2.course_id, student_id=student2.user_id, status="enrolled")
        db.add_all([e1, e2, e3, e4])
        await db.flush()

        print("Seeding course syllabus & RAG document...")
        doc = UploadedDocument(
            course_id=c1.course_id,
            uploader_id=faculty.user_id,
            filename_safe="cs401_lecture_notes_seed.pdf",
            original_filename="CS401 Lecture Notes — Generative AI Foundations.pdf",
            mime_type="application/pdf",
            file_size=1048576,
            storage_path="uploads/cs401_lecture_notes.pdf",
            is_approved=True,
            text_extracted=True
        )
        db.add(doc)
        await db.flush()

        chunks_data = [
            (1, 1, "Module 1: Foundations of Generative AI in Academic Systems. Generative AI leverages deep neural transformer architectures trained on vast corpora to generate coherent natural language, structured code, and multi-modal responses. Unlike discriminative models that predict labels, generative models model the joint probability distribution of sequences."),
            (2, 1, "Transformer Architecture & Attention: The self-attention mechanism computes attention weights between all token pairs in a sequence, allowing the model to capture long-range contextual dependencies without recurrent bottlenecking. Scaled dot-product attention is formalized as Attention(Q, K, V) = softmax((Q K^T) / sqrt(d_k)) V."),
            (3, 2, "Retrieval-Augmented Generation (RAG): Pure generative models suffer from knowledge cutoffs and hallucinations. RAG bridges this gap by marrying a dense or lexical retrieval system with the generation model. When a query is received, the vector store retrieves the top-k relevant document chunks based on cosine similarity."),
            (4, 2, "Context Grounding and Hallucination Mitigation: Grounding LLM responses in official university course syllabi ensures student answers contain verifiable citations. The system prompt directs the model to reject queries unsupported by context and avoid making unverified claims."),
            (5, 3, "Module 3: Autonomous Attendance & Verification Workflows. Academic attendance systems require strict determinism and tamper-resistance. Generative AI must not be used for high-stakes decisions like attendance marking or disciplinary status. Instead, rule-based deterministic state machines validate credentials, enrollment status, time windows, and single-scan constraints."),
            (6, 4, "Security Guardrails in Campus Applications: OWASP security principles dictate strict rate limiting on authentication routes (20 requests per 15 minutes), progressive account lockouts after repeated authentication failures, Argon2id cryptographic hashing for passwords, and time-expiring session codes to prevent replay attacks.")
        ]

        for idx, page, text in chunks_data:
            chunk = DocumentChunk(
                doc_id=doc.doc_id,
                chunk_index=idx,
                page_number=page,
                content_text=text
            )
            db.add(chunk)

        print("Seeding sample published study note...")
        note = GeneratedNote(
            generated_by=faculty.user_id,
            course_id=c1.course_id,
            title="Study Notes: Generative AI & Autonomous Systems Architecture",
            content_markdown="""# Generative AI & Autonomous Systems Architecture

## Executive Summary
This master revision guide covers the core architectural principles connecting Generative AI (LLMs, RAG, Attention) with deterministic autonomous campus workflows.

## 1. Key Concepts
- **Transformer Self-Attention**: Connects distant token dependencies across sequences.
- **RAG (Retrieval-Augmented Generation)**: Grounding generative outputs against verified institutional course syllabi.
- **Deterministic Workflows**: Rule-based validation layers ensuring tamper-proof attendance recording.

## 2. Review Questions
1. Why is RAG preferred over fine-tuning for rapidly updating course materials?
2. What role do time-limited session tokens play in preventing attendance proxy check-ins?
""",
            source_topic="Generative AI & Autonomous Systems Architecture",
            status="published"
        )
        db.add(note)

        print("Seeding sample quiz...")
        quiz = Quiz(
            course_id=c1.course_id,
            generated_by=faculty.user_id,
            title="CS401 Unit 1 Review: GenAI & RAG Pipelines",
            difficulty="medium",
            question_types="mcq,true_false,short_answer",
            source_topic="Generative AI Foundations",
            status="published",
            timer_minutes=15
        )
        db.add(quiz)
        await db.flush()

        q1 = Question(
            quiz_id=quiz.quiz_id,
            question_type="mcq",
            question_text="What is the primary role of Retrieval-Augmented Generation (RAG) in an academic assistant?",
            options='["To eliminate all database queries", "To ground AI responses in approved course lecture documents and prevent hallucinations", "To automatically issue university degree certificates", "To replace human professors entirely"]',
            correct_answer="To ground AI responses in approved course lecture documents and prevent hallucinations",
            explanation="RAG fetches verified course document chunks and injects them into the prompt context, grounding the LLM's response with verifiable citations.",
            order_index=1
        )
        q2 = Question(
            quiz_id=quiz.quiz_id,
            question_type="true_false",
            question_text="True or False: Autonomous AI models should be given unmonitored authority to expel students or alter official grades.",
            options='["True", "False"]',
            correct_answer="False",
            explanation="High-stakes academic actions require human-in-the-loop oversight to ensure fairness, accountability, and institutional compliance.",
            order_index=2
        )
        q3 = Question(
            quiz_id=quiz.quiz_id,
            question_type="mcq",
            question_text="Which cryptographic hashing algorithm is recommended by OWASP for password storage?",
            options='["MD5", "SHA-1", "Argon2id", "ROT13"]',
            correct_answer="Argon2id",
            explanation="Argon2id is the winner of the Password Hashing Competition and provides superior memory-hard resistance against GPU/ASIC brute-force attacks.",
            order_index=3
        )
        db.add_all([q1, q2, q3])

        print("Seeding sample active attendance session...")
        now = datetime.now(timezone.utc)
        session = AttendanceSession(
            course_id=c1.course_id,
            faculty_id=faculty.user_id,
            session_date=now,
            window_start=now - timedelta(minutes=5),
            window_end=now + timedelta(minutes=45),
            session_code="GEN789",
            is_active=True
        )
        db.add(session)
        await db.flush()

        # Seed pre-created records for both enrolled students
        rec1 = AttendanceRecord(
            session_id=session.session_id,
            student_id=student1.user_id,
            status="present",
            check_in_time=now - timedelta(minutes=2),
            capture_method="code",
            is_verified=True,
            is_exception=False
        )
        rec2 = AttendanceRecord(
            session_id=session.session_id,
            student_id=student2.user_id,
            status="absent",
            check_in_time=None,
            capture_method="system_init",
            is_verified=False,
            is_exception=False
        )
        db.add_all([rec1, rec2])

        await db.commit()
        print("Database seeded successfully!")
        print("=" * 60)
        print("DEMO CREDENTIALS:")
        print("Admin:   admin@smartcampus.edu          | Admin@12345")
        print("Faculty: prof.sharma@smartcampus.edu    | Faculty@12345")
        print("Student: student@smartcampus.edu        | Student@12345")
        print("Active Session Code for CS401: GEN789")
        print("=" * 60)


if __name__ == "__main__":
    asyncio.run(seed())
