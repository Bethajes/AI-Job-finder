"""Notification list, devices for push, and preferences."""

import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.dependencies import get_current_user
from app.core.database import get_db
from app.core.pagination import compute_pagination
from app.models.user import DEFAULT_NOTIFICATION_PREFERENCES, User
from app.repositories.notification_repository import NotificationRepository
from app.schemas.auth import MessageResponse
from app.schemas.notification import (
    DeviceTokenActionResponse,
    DeviceTokenCreate,
    DeviceTokenRemove,
    NotificationListResponse,
    NotificationPreferences,
    NotificationPreferencesUpdate,
    NotificationView,
    UnreadCount,
)
from app.services.notification_service import NotificationService

router = APIRouter(tags=["notifications"])


def _get_service(session: AsyncSession) -> NotificationService:
    return NotificationService(session)


# ── Notification list ──────────────────────────────────────────────


@router.get("/notifications", response_model=NotificationListResponse)
async def list_notifications(
    unread_only: bool = False,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> NotificationListResponse:
    """The user's notifications, newest first."""
    repository = NotificationRepository(session)
    items, total = await repository.list_for_user(
        current_user.id, unread_only=unread_only, offset=(page - 1) * limit, limit=limit
    )
    return NotificationListResponse(
        items=[NotificationView.model_validate(item) for item in items],
        unread=await repository.count_unread(current_user.id),
        **compute_pagination(total=total, page=page, limit=limit),
    )


@router.post("/notifications/read-all", response_model=UnreadCount)
async def mark_all_read(
    current_user: User = Depends(get_current_user), session: AsyncSession = Depends(get_db)
) -> UnreadCount:
    await NotificationRepository(session).mark_read(current_user.id)
    await session.commit()
    return UnreadCount(unread=0)


@router.post("/notifications/{notification_id}/read", response_model=UnreadCount)
async def mark_read(
    notification_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> UnreadCount:
    """Safe to repeat. An id that is not the user's own changes nothing."""
    repository = NotificationRepository(session)
    await repository.mark_read(current_user.id, notification_id)
    await session.commit()
    return UnreadCount(unread=await repository.count_unread(current_user.id))


# ── Device tokens ───────────────────────────────────────────────────────


@router.post("/device-tokens", status_code=201, response_model=DeviceTokenActionResponse)
async def register_device_token(
    body: DeviceTokenCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> DeviceTokenActionResponse:
    """Register (or update) a device token for push notifications."""
    svc = _get_service(session)
    device_token = await svc.save_device_token(
        user_id=current_user.id,
        token=body.device_token,
        device_type=body.device_type,
    )
    await session.commit()
    return DeviceTokenActionResponse(
        id=device_token.id,
        device_type=device_token.device_type,
        message="Device token registered",
    )


@router.delete("/device-tokens", response_model=MessageResponse)
async def remove_device_token(
    body: DeviceTokenRemove,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> MessageResponse:
    """Remove a device token (e.g. on logout or app uninstall)."""
    svc = _get_service(session)
    removed = await svc.remove_device_token(
        user_id=current_user.id,
        token=body.device_token,
    )
    await session.commit()
    return MessageResponse(
        message="Device token removed" if removed else "Device token not found"
    )


# ── Notification preferences ───────────────────────────────────────────


@router.get("/users/me/notification-preferences", response_model=NotificationPreferences)
async def get_notification_preferences(
    current_user: User = Depends(get_current_user),
) -> NotificationPreferences:
    """Get the current user's notification preferences."""
    stored = current_user.notification_preferences or {}
    merged = dict(DEFAULT_NOTIFICATION_PREFERENCES)
    merged.update(stored)
    return NotificationPreferences(**merged)


@router.put("/users/me/notification-preferences", response_model=NotificationPreferences)
async def update_notification_preferences(
    body: NotificationPreferencesUpdate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> NotificationPreferences:
    """Update notification preferences (partial update)."""
    stored = current_user.notification_preferences or {}
    merged = dict(DEFAULT_NOTIFICATION_PREFERENCES)
    merged.update(stored)

    updates = body.model_dump(exclude_unset=True)
    merged.update(updates)

    current_user.notification_preferences = merged
    session.add(current_user)
    await session.commit()

    return NotificationPreferences(**merged)
