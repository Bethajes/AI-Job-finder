"""Notification list and device tokens."""

import uuid
from collections.abc import Sequence
from datetime import UTC, datetime

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.device_token import DeviceToken, _hash_token
from app.models.notification import Notification


class DeviceTokenRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def upsert_token(
        self,
        user_id: uuid.UUID,
        token: str,
        device_type: str,
    ) -> DeviceToken:
        """Register a device token, re-assigning ownership if the same token
        already belongs to a different user.

        Returns the (possibly updated) ``DeviceToken`` instance.
        """
        token_hash = _hash_token(token)
        result = await self.session.execute(
            select(DeviceToken).where(DeviceToken.token_hash == token_hash)
        )
        existing = result.scalar_one_or_none()

        if existing is not None:
            existing.user_id = user_id
            existing.device_type = device_type
            existing.is_active = True
            existing.token = token
            await self.session.flush()
            return existing

        device_token = DeviceToken(
            user_id=user_id,
            token=token,
            token_hash=token_hash,
            device_type=device_type,
        )
        self.session.add(device_token)
        await self.session.flush()
        await self.session.refresh(device_token)
        return device_token

    async def get_by_token_hash(self, token_hash: str) -> DeviceToken | None:
        result = await self.session.execute(
            select(DeviceToken).where(DeviceToken.token_hash == token_hash)
        )
        return result.scalar_one_or_none()

    async def get_active_tokens_for_user(
        self, user_id: uuid.UUID
    ) -> Sequence[str]:
        """Return the raw token strings for all active devices of a user."""
        result = await self.session.execute(
            select(DeviceToken.token).where(
                DeviceToken.user_id == user_id,
                DeviceToken.is_active.is_(True),
            )
        )
        return result.scalars().all()

    async def get_active_tokens_for_users(self, user_ids: Sequence[uuid.UUID]) -> list[str]:
        result = await self.session.execute(
            select(DeviceToken.token).where(
                DeviceToken.user_id.in_(user_ids), DeviceToken.is_active.is_(True)
            )
        )
        return list(result.scalars().all())

    async def delete_for_user(self, user_id: uuid.UUID, token: str) -> bool:
        """Delete one of the user's own device tokens. False when not theirs."""
        token_hash = _hash_token(token)
        result = await self.session.execute(
            select(DeviceToken).where(
                DeviceToken.token_hash == token_hash, DeviceToken.user_id == user_id
            )
        )
        device_token = result.scalar_one_or_none()
        if device_token is None:
            return False
        await self.session.delete(device_token)
        await self.session.flush()
        return True

    async def deactivate_tokens(self, token_hashes: list[str]) -> None:
        """Deactivate a batch of invalid tokens (called after FCM errors)."""
        if not token_hashes:
            return
        await self.session.execute(
            update(DeviceToken)
            .where(DeviceToken.token_hash.in_(token_hashes))
            .values(is_active=False)
        )
        await self.session.flush()


class NotificationRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_for_user(
        self, user_id: uuid.UUID, *, unread_only: bool, offset: int, limit: int
    ) -> tuple[Sequence[Notification], int]:
        conditions = [Notification.user_id == user_id]
        if unread_only:
            conditions.append(Notification.read_at.is_(None))
        total = await self.session.scalar(select(func.count(Notification.id)).where(*conditions))
        result = await self.session.execute(
            select(Notification)
            .where(*conditions)
            .order_by(Notification.created_at.desc(), Notification.id)
            .offset(offset)
            .limit(limit)
        )
        return result.scalars().all(), total or 0

    async def count_unread(self, user_id: uuid.UUID) -> int:
        return (
            await self.session.scalar(
                select(func.count(Notification.id)).where(
                    Notification.user_id == user_id, Notification.read_at.is_(None)
                )
            )
            or 0
        )

    async def mark_read(self, user_id: uuid.UUID, notification_id: uuid.UUID | None = None) -> int:
        """Mark one or, without an id, every notification of the user as read."""
        conditions = [Notification.user_id == user_id, Notification.read_at.is_(None)]
        if notification_id is not None:
            conditions.append(Notification.id == notification_id)
        result = await self.session.execute(
            update(Notification).where(*conditions).values(read_at=datetime.now(UTC))
        )
        return result.rowcount or 0
