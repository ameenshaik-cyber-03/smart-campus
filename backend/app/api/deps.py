"""
Smart Campus – FastAPI Dependency Injection
get_current_user, require_role guards
"""
from typing import Optional
from fastapi import Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime, timezone

from app.core.database import get_db
from app.core.security import decode_token, hash_token
from app.core.exceptions import CredentialsException, ForbiddenException
from app.models import User, UserSession, UserRole

security = HTTPBearer(auto_error=False)


async def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: AsyncSession = Depends(get_db),
) -> User:
    token = None
    # Try Authorization header first
    if credentials:
        token = credentials.credentials
    # Fallback: cookie
    if not token:
        token = request.cookies.get("access_token")

    if not token:
        raise CredentialsException()

    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        raise CredentialsException()

    user_id: str = payload.get("sub")
    if not user_id:
        raise CredentialsException()

    # Verify session is not revoked
    token_hash = hash_token(token)
    result = await db.execute(
        select(UserSession).where(
            UserSession.token_hash == token_hash,
            UserSession.revoked_at.is_(None),
            UserSession.expires_at > datetime.now(timezone.utc),
        )
    )
    session = result.scalar_one_or_none()
    if not session:
        raise CredentialsException("Session expired or revoked.")

    result = await db.execute(select(User).where(User.user_id == user_id, User.is_active == True))
    user = result.scalar_one_or_none()
    if not user:
        raise CredentialsException()

    return user


def require_role(*roles: str):
    """Dependency factory for role-based access control."""
    async def _check(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in roles:
            raise ForbiddenException()
        return current_user
    return _check


async def require_student(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != UserRole.STUDENT:
        raise ForbiddenException("Student access required.")
    return current_user


async def require_faculty(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role not in (UserRole.FACULTY, UserRole.ADMIN):
        raise ForbiddenException("Faculty access required.")
    return current_user


async def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != UserRole.ADMIN:
        raise ForbiddenException("Admin access required.")
    return current_user
