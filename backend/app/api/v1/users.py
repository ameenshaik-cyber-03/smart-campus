"""Smart Campus – Users API"""
from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.security import verify_password, hash_password
from app.core.exceptions import CredentialsException, NotFoundException
from app.models import User, UserSession, Department, AuditLog
from app.schemas.schemas import UserResponse, UserUpdateRequest, ChangePasswordRequest, SessionInfo, DepartmentResponse, MessageOut
from app.api.deps import get_current_user, require_admin
from app.services.audit_service import log_action
from typing import List
from datetime import datetime, timezone

router = APIRouter()


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)


@router.patch("/me", response_model=UserResponse)
async def update_me(
    body: UserUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if body.full_name:
        current_user.full_name = body.full_name
    if body.theme_preference in ("light", "dark", "system"):
        current_user.theme_preference = body.theme_preference
    await db.commit()
    await db.refresh(current_user)
    return UserResponse.model_validate(current_user)


@router.post("/me/change-password", response_model=MessageOut)
async def change_password(
    request: Request,
    body: ChangePasswordRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not verify_password(body.current_password, current_user.password_hash):
        raise CredentialsException("Current password is incorrect.")
    current_user.password_hash = hash_password(body.new_password)
    # Revoke all sessions
    result = await db.execute(
        select(UserSession).where(UserSession.user_id == current_user.user_id, UserSession.revoked_at.is_(None))
    )
    for s in result.scalars().all():
        s.revoked_at = datetime.now(timezone.utc)
    await db.commit()
    await log_action(db, current_user.user_id, "password_changed", "user", current_user.user_id, request)
    return {"message": "Password changed successfully. Please log in again."}


@router.get("/me/sessions", response_model=List[SessionInfo])
async def get_sessions(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(UserSession).where(
            UserSession.user_id == current_user.user_id,
            UserSession.revoked_at.is_(None),
            UserSession.expires_at > datetime.now(timezone.utc),
        )
    )
    return [SessionInfo.model_validate(s) for s in result.scalars().all()]


@router.delete("/me/sessions/{session_id}", response_model=MessageOut)
async def revoke_session(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(UserSession).where(UserSession.session_id == session_id, UserSession.user_id == current_user.user_id)
    )
    session = result.scalar_one_or_none()
    if not session:
        raise NotFoundException("Session not found.")
    session.revoked_at = datetime.now(timezone.utc)
    await db.commit()
    return {"message": "Session revoked."}


@router.get("/departments", response_model=List[DepartmentResponse])
async def get_departments(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Department))
    return [DepartmentResponse.model_validate(d) for d in result.scalars().all()]


@router.delete("/me/conversations", response_model=MessageOut)
async def delete_all_conversations(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from app.models import Conversation
    result = await db.execute(select(Conversation).where(Conversation.student_id == current_user.user_id))
    for conv in result.scalars().all():
        await db.delete(conv)
    await db.commit()
    return {"message": "All conversations deleted."}
