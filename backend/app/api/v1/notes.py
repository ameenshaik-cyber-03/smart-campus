"""
Notes API – Module 2: AI Notes Generator.
Generates structured study notes from topics or uploaded PDFs, allows editing, saving, and faculty review.
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, or_
from typing import List, Optional
import logging

from app.core.database import get_db
from app.core.exceptions import NotFoundException, ForbiddenException, BadRequestException
from app.models.models import User, GeneratedNote, Course, UploadedDocument, DocumentChunk
from app.schemas.schemas import (
    GenerateNotesRequest, NoteResponse, UpdateNoteRequest, MessageOut
)
from app.api.deps import get_current_user, require_faculty
from app.services.ai_service import ai_service

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("", response_model=List[NoteResponse])
async def list_notes(
    course_id: Optional[str] = None,
    status: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(GeneratedNote)
    
    if current_user.role == "student":
        # Students see published notes OR their own created drafts
        query = query.where(
            or_(
                GeneratedNote.status == "published",
                GeneratedNote.generated_by == current_user.user_id
            )
        )
    elif current_user.role == "faculty":
        # Faculty see notes for their courses or created by them
        query = query.where(
            or_(
                GeneratedNote.generated_by == current_user.user_id,
                GeneratedNote.status.in_(["pending_review", "published"])
            )
        )

    if course_id:
        query = query.where(GeneratedNote.course_id == course_id)
    if status:
        query = query.where(GeneratedNote.status == status)

    query = query.order_by(desc(GeneratedNote.created_at))
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/generate", response_model=NoteResponse, status_code=201)
async def generate_notes(
    req: GenerateNotesRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if not req.topic and not req.doc_id:
        raise BadRequestException("Either a topic or a document ID must be provided.")

    context_text = ""
    topic_name = req.topic or "Course Document Analysis"

    if req.doc_id:
        doc_res = await db.execute(select(UploadedDocument).where(UploadedDocument.doc_id == req.doc_id))
        doc = doc_res.scalar_one_or_none()
        if doc:
            topic_name = req.topic or f"Notes on {doc.title}"
            # Fetch some chunks
            chunks_res = await db.execute(
                select(DocumentChunk).where(DocumentChunk.doc_id == req.doc_id).limit(10)
            )
            chunks = chunks_res.scalars().all()
            context_text = "\n\n".join([c.content for c in chunks])

    ai_result = await ai_service.generate_notes(topic=topic_name, context_text=context_text)

    # Initial status: students save as 'draft', faculty can directly publish or save as 'published'
    init_status = "published" if current_user.role in ["faculty", "admin"] else "draft"

    note = GeneratedNote(
        generated_by=current_user.user_id,
        course_id=req.course_id,
        title=ai_result["title"],
        content_markdown=ai_result["content"],
        source_topic=topic_name,
        status=init_status
    )
    db.add(note)
    await db.commit()
    await db.refresh(note)
    return note


@router.get("/{note_id}", response_model=NoteResponse)
async def get_note(
    note_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    res = await db.execute(select(GeneratedNote).where(GeneratedNote.note_id == note_id))
    note = res.scalar_one_or_none()
    if not note:
        raise NotFoundException("Note not found.")

    if current_user.role == "student" and note.status != "published" and note.generated_by != current_user.user_id:
        raise ForbiddenException("You do not have permission to view this draft note.")

    return note


@router.put("/{note_id}", response_model=NoteResponse)
async def update_note(
    note_id: str,
    req: UpdateNoteRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    res = await db.execute(select(GeneratedNote).where(GeneratedNote.note_id == note_id))
    note = res.scalar_one_or_none()
    if not note:
        raise NotFoundException("Note not found.")

    if note.generated_by != current_user.user_id and current_user.role not in ["faculty", "admin"]:
        raise ForbiddenException("Cannot edit notes created by another user.")

    if req.title is not None:
        note.title = req.title.strip()
    if req.content_markdown is not None:
        note.content_markdown = req.content_markdown

    await db.commit()
    await db.refresh(note)
    return note


@router.post("/{note_id}/publish", response_model=NoteResponse)
async def publish_note(
    note_id: str,
    current_user: User = Depends(require_faculty),
    db: AsyncSession = Depends(get_db)
):
    res = await db.execute(select(GeneratedNote).where(GeneratedNote.note_id == note_id))
    note = res.scalar_one_or_none()
    if not note:
        raise NotFoundException("Note not found.")

    note.status = "published"
    await db.commit()
    await db.refresh(note)
    return note


@router.delete("/{note_id}", response_model=MessageOut)
async def delete_note(
    note_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    res = await db.execute(select(GeneratedNote).where(GeneratedNote.note_id == note_id))
    note = res.scalar_one_or_none()
    if not note:
        raise NotFoundException("Note not found.")

    if note.generated_by != current_user.user_id and current_user.role not in ["faculty", "admin"]:
        raise ForbiddenException("Permission denied to delete this note.")

    await db.delete(note)
    await db.commit()
    return {"message": "Note deleted successfully."}
