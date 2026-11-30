"""
Chat API – Module 1: AI Study Assistant.
Provides conversational doubt-solving, RAG context retrieval, citations, and message feedback.
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from typing import List, Optional
import json
import logging

from app.core.database import get_db
from app.core.exceptions import NotFoundException, ForbiddenException
from app.models.models import (
    User, Conversation, Message, Course, DocumentChunk, UploadedDocument
)
from app.schemas.schemas import (
    ConversationResponse, MessageResponse, SendMessageRequest, FeedbackRequest, MessageOut
)
from app.api.deps import get_current_user
from app.services.ai_service import ai_service
from app.services.rag_service import rag_service

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/conversations", response_model=List[ConversationResponse])
async def list_conversations(
    course_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(Conversation).where(Conversation.student_id == current_user.user_id)
    if course_id:
        query = query.where(Conversation.course_id == course_id)
    query = query.order_by(desc(Conversation.updated_at))
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/conversations", response_model=ConversationResponse, status_code=201)
async def create_conversation(
    course_id: Optional[str] = None,
    title: Optional[str] = "New Study Session",
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    conv = Conversation(
        student_id=current_user.user_id,
        course_id=course_id,
        title=title or "New Study Session"
    )
    db.add(conv)
    await db.commit()
    await db.refresh(conv)
    return conv


@router.get("/conversations/{conv_id}/messages", response_model=List[MessageResponse])
async def get_conversation_messages(
    conv_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    conv_res = await db.execute(
        select(Conversation).where(
            Conversation.conv_id == conv_id,
            Conversation.student_id == current_user.user_id
        )
    )
    conv = conv_res.scalar_one_or_none()
    if not conv:
        raise NotFoundException("Conversation not found.")

    res = await db.execute(
        select(Message).where(Message.conv_id == conv_id).order_by(Message.created_at)
    )
    return res.scalars().all()


@router.delete("/conversations/{conv_id}", response_model=MessageOut)
async def delete_conversation(
    conv_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    conv_res = await db.execute(
        select(Conversation).where(
            Conversation.conv_id == conv_id,
            Conversation.student_id == current_user.user_id
        )
    )
    conv = conv_res.scalar_one_or_none()
    if not conv:
        raise NotFoundException("Conversation not found.")

    await db.delete(conv)
    await db.commit()
    return {"message": "Conversation deleted successfully."}


@router.post("/conversations/{conv_id}/messages", response_model=MessageResponse)
async def send_message(
    conv_id: str,
    req: SendMessageRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    conv_res = await db.execute(
        select(Conversation).where(
            Conversation.conv_id == conv_id,
            Conversation.student_id == current_user.user_id
        )
    )
    conv = conv_res.scalar_one_or_none()
    if not conv:
        raise NotFoundException("Conversation not found.")

    # 1. Save user message
    user_msg = Message(
        conv_id=conv_id,
        role="user",
        content=req.content.strip()
    )
    db.add(user_msg)
    await db.flush()

    # 2. Update conversation title if first message
    if conv.title == "New Study Session":
        snippet = req.content.strip()[:40]
        conv.title = snippet + ("..." if len(req.content.strip()) > 40 else "")

    # 3. Retrieve RAG chunks if course_id or doc_id provided
    rag_context = ""
    retrieved_sources = []
    
    target_course_id = req.course_id or conv.course_id
    if target_course_id or req.doc_id:
        chunk_query = select(DocumentChunk).join(UploadedDocument)
        if req.doc_id:
            chunk_query = chunk_query.where(UploadedDocument.doc_id == req.doc_id)
        elif target_course_id:
            chunk_query = chunk_query.where(
                UploadedDocument.course_id == target_course_id,
                UploadedDocument.is_approved == True
            )
        
        chunks_result = await db.execute(chunk_query.limit(200))
        db_chunks = chunks_result.scalars().all()
        
        if db_chunks:
            # Build memory chunk objects
            doc_ids = list({c.doc_id for c in db_chunks})
            docs_res = await db.execute(select(UploadedDocument).where(UploadedDocument.doc_id.in_(doc_ids)))
            doc_map = {d.doc_id: d.original_filename for d in docs_res.scalars().all()}
            
            chunk_payloads = [
                {
                    "id": c.chunk_id,
                    "content": c.content_text,
                    "page_number": c.page_number,
                    "document_id": c.doc_id,
                    "document_title": doc_map.get(c.doc_id, "Course Document")
                }
                for c in db_chunks
            ]
            top_chunks = rag_service.retrieve_relevant_chunks(req.content, chunk_payloads, top_k=4)
            if top_chunks:
                rag_context = rag_service.build_rag_context(top_chunks)
                retrieved_sources = [
                    f"{c['document_title']} (Page {c['page_number']})"
                    for c in top_chunks
                ]

    # 4. Fetch recent conversation history
    history_res = await db.execute(
        select(Message)
        .where(Message.conv_id == conv_id)
        .order_by(desc(Message.created_at))
        .limit(6)
    )
    recent_messages = list(reversed(history_res.scalars().all()))
    history_payload = [
        {"role": m.role, "content": m.content}
        for m in recent_messages
        if m.role in ["user", "assistant"]
    ]

    # 5. Generate AI response
    ai_out = await ai_service.generate_chat_response(
        prompt=req.content,
        depth_mode=req.explanation_mode,
        context=rag_context if rag_context else None,
        chat_history=history_payload
    )

    all_citations = list(dict.fromkeys(retrieved_sources + ai_out.get("citations", [])))

    # 6. Save assistant message
    assistant_msg = Message(
        conv_id=conv_id,
        role="assistant",
        content=ai_out["answer"],
        source_chunks=json.dumps(all_citations) if all_citations else None
    )
    db.add(assistant_msg)
    await db.commit()
    await db.refresh(assistant_msg)
    return assistant_msg


@router.post("/messages/{msg_id}/feedback", response_model=MessageOut)
async def submit_feedback(
    msg_id: str,
    req: FeedbackRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    msg_res = await db.execute(
        select(Message).join(Conversation).where(
            Message.msg_id == msg_id,
            Conversation.student_id == current_user.user_id
        )
    )
    msg = msg_res.scalar_one_or_none()
    if not msg:
        raise NotFoundException("Message not found.")

    if req.feedback not in ["helpful", "not_helpful"]:
        req.feedback = "helpful"

    msg.feedback = req.feedback
    await db.commit()
    return {"message": "Thank you for your feedback!"}
