"""Schemas for notifications, devices and preferences."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.notification import NotificationType

DeviceTypeLiteral = Literal["ios", "android", "web"]


# ── Notification list ───────────────────────────────────────────────────


class NotificationView(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    type: NotificationType
    title: str
    body: str
    data: dict[str, str]
    read_at: datetime | None
    created_at: datetime


class NotificationListResponse(BaseModel):
    items: list[NotificationView]
    unread: int
    total: int
    page: int
    limit: int
    pages: int
    has_next: bool
    has_previous: bool


class UnreadCount(BaseModel):
    unread: int


# ── Device tokens ───────────────────────────────────────────────────────


class DeviceTokenCreate(BaseModel):
    device_token: str = Field(min_length=1, max_length=4096)
    device_type: DeviceTypeLiteral = "android"


class DeviceTokenRemove(BaseModel):
    device_token: str = Field(min_length=1, max_length=4096)


class DeviceTokenView(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    device_type: str
    created_at: datetime


class DeviceTokenActionResponse(BaseModel):
    id: uuid.UUID
    device_type: str
    message: str


# ── Notification preferences ────────────────────────────────────────────

# Defaults kept in sync with app.models.user.DEFAULT_NOTIFICATION_PREFERENCES


class NotificationPreferences(BaseModel):
    application_updates: bool = True
    new_jobs: bool = True
    marketing: bool = False
    in_app: bool = True


class NotificationPreferencesUpdate(BaseModel):
    """Partial update: only supplied fields are merged."""

    model_config = ConfigDict(extra="forbid")

    application_updates: bool | None = None
    new_jobs: bool | None = None
    marketing: bool | None = None
    in_app: bool | None = None
