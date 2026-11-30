"""
Smart Campus – Audit Log Service
"""
from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession
from app.models import AuditLog
import logging

logger = logging.getLogger(__name__)


async def log_action(
    db: AsyncSession,
    user_id: str | None,
    action: str,
    resource_type: str | None = None,
    resource_id: str | None = None,
    request: Request | None = None,
    details: dict | None = None,
):
    try:
        log = AuditLog(
            user_id=user_id,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            ip_address=request.client.host if request and request.client else None,
            user_agent=request.headers.get("User-Agent") if request else None,
            details=str(details) if details else None,
        )
        db.add(log)
        await db.commit()
    except Exception as e:
        logger.error(f"Failed to write audit log: {e}")
