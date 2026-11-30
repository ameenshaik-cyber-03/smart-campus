"""Smart Campus – Courses API"""
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List, Optional
import uuid, os, aiofiles

from app.core.database import get_db
from app.core.config import settings
from app.core.exceptions import NotFoundException, ForbiddenException
from app.models import Course, Enrollment, UploadedDocument, Department, User, UserRole
from app.schemas.schemas import CourseResponse, EnrollmentResponse, CreateCourseRequest, MessageOut
from app.api.deps import get_current_user, require_admin

router = APIRouter()

ALLOWED_MIME = {"application/pdf"}
MAX_SIZE = settings.MAX_FILE_SIZE_MB * 1024 * 1024


@router.get("", response_model=List[CourseResponse])
@router.get("/", response_model=List[CourseResponse])
async def list_courses(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role == UserRole.ADMIN:
        result = await db.execute(select(Course).where(Course.is_active == True))
    elif current_user.role == UserRole.FACULTY:
        result = await db.execute(select(Course).where(Course.faculty_id == current_user.user_id, Course.is_active == True))
    else:
        # Student: only enrolled courses
        result = await db.execute(
            select(Course).join(Enrollment, Enrollment.course_id == Course.course_id).where(
                Enrollment.student_id == current_user.user_id,
                Enrollment.status.in_(["active", "enrolled"]),
                Course.is_active == True,
            )
        )
    return [CourseResponse.model_validate(c) for c in result.scalars().all()]


@router.get("/{course_id}", response_model=CourseResponse)
async def get_course(
    course_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Course).where(Course.course_id == course_id))
    course = result.scalar_one_or_none()
    if not course:
        raise NotFoundException("Course not found.")
    return CourseResponse.model_validate(course)


@router.post("/", response_model=CourseResponse, status_code=201)
async def create_course(
    body: CreateCourseRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    course = Course(**body.model_dump())
    db.add(course)
    await db.commit()
    await db.refresh(course)
    return CourseResponse.model_validate(course)


@router.post("/{course_id}/enroll/{student_id}", response_model=MessageOut)
async def enroll_student(
    course_id: str,
    student_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    enrollment = Enrollment(course_id=course_id, student_id=student_id)
    db.add(enrollment)
    await db.commit()
    return {"message": "Student enrolled successfully."}


@router.post("/{course_id}/documents", status_code=201)
async def upload_document(
    course_id: str,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role == UserRole.STUDENT:
        raise ForbiddenException("Students cannot upload course documents.")

    # Validate file type
    content_type = file.content_type or ""
    if content_type not in ALLOWED_MIME:
        raise HTTPException(status_code=400, detail="Only PDF files are allowed.")

    # Read and check size
    file_bytes = await file.read()
    if len(file_bytes) > MAX_SIZE:
        raise HTTPException(status_code=413, detail=f"File exceeds {settings.MAX_FILE_SIZE_MB}MB limit.")

    # Validate it's actually a PDF
    if not file_bytes.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="File does not appear to be a valid PDF.")

    # Safe filename
    safe_name = f"{uuid.uuid4()}.pdf"
    upload_dir = os.path.abspath(settings.UPLOAD_DIR)
    os.makedirs(upload_dir, exist_ok=True)
    storage_path = os.path.join(upload_dir, safe_name)

    async with aiofiles.open(storage_path, "wb") as f:
        await f.write(file_bytes)

    doc = UploadedDocument(
        course_id=course_id,
        uploader_id=current_user.user_id,
        filename_safe=safe_name,
        original_filename=file.filename or "document.pdf",
        mime_type=content_type,
        file_size=len(file_bytes),
        storage_path=storage_path,
        is_approved=current_user.role == UserRole.ADMIN,
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)

    return {"doc_id": doc.doc_id, "filename": doc.original_filename, "message": "Document uploaded. Pending faculty approval."}


@router.get("/{course_id}/documents")
async def list_documents(
    course_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(UploadedDocument).where(UploadedDocument.course_id == course_id)
    )
    docs = result.scalars().all()
    return [{"doc_id": d.doc_id, "original_filename": d.original_filename, "is_approved": d.is_approved, "created_at": d.created_at} for d in docs]


@router.patch("/{course_id}/documents/{doc_id}/approve", response_model=MessageOut)
async def approve_document(
    course_id: str,
    doc_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role == UserRole.STUDENT:
        raise ForbiddenException()
    result = await db.execute(select(UploadedDocument).where(UploadedDocument.doc_id == doc_id))
    doc = result.scalar_one_or_none()
    if not doc:
        raise NotFoundException("Document not found.")
    doc.is_approved = True
    doc.approved_by = current_user.user_id
    await db.commit()
    return {"message": "Document approved."}
