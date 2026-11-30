"""
Notifications API – User notifications for attendance, review alerts, and system announcements.
"""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from typing import List
import logging

from app.core.database import get_db
from app.core.exceptions import NotFoundException
from app.models.models import User, Notification
from app.schemas.schemas import NotificationResponse, MessageOut
from app.api.deps import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("", response_model=List[NotificationResponse])
async def list_notifications(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    res = await db.execute(
        select(Notification)
        .where(Notification.user_id == current_user.user_id)
        .order_by(desc(Notification.created_at))
        .limit(30)
    )
    return res.scalars().all()


@router.patch("/{notif_id}/read", response_model=NotificationResponse)
async def mark_read(
    notif_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    res = await db.execute(
        select(Notification).where(
            Notification.notif_id == notif_id,
            Notification.user_id == current_user.user_id
        )
    )
    notif = res.scalar_one_or_none()
    if notif:
        notif.is_read = True
        await db.commit()
        await db.refresh(notif)
        return notif
    raise NotFoundException("Notification not found.")


@router.post("/mark-all-read", response_model=MessageOut)
async def mark_all_read(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    res = await db.execute(
        select(Notification).where(
            Notification.user_id == current_user.user_id,
            Notification.is_read == False
        )
    )
    for n in res.scalars().all():
        n.is_read = True
    await db.commit()
    return {"message": "All notifications marked as read."}
