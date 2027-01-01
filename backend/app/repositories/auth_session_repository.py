import uuid
from datetime import UTC, datetime

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.auth_session import AuthSession
from app.models.user import User


class AuthSessionRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(
        self, *, user_id: uuid.UUID, expires_at: datetime, user_agent: str | None
    ) -> AuthSession:
        auth_session = AuthSession(
            user_id=user_id,
            refresh_jti=uuid.uuid4(),
            expires_at=expires_at,
            user_agent=user_agent[:255] if user_agent else None,
        )
        self.session.add(auth_session)
        await self.session.flush()
        return auth_session

    async def get_for_update(self, session_id: uuid.UUID) -> AuthSession | None:
        """Lock the row so concurrent refreshes are handled one at a time."""
        result = await self.session.execute(
            select(AuthSession).where(AuthSession.id == session_id).with_for_update()
        )
        return result.scalar_one_or_none()

    async def get_active_user(self, session_id: uuid.UUID, user_id: uuid.UUID) -> User | None:
        """The user, provided the session is theirs and still signed in."""
        result = await self.session.execute(
            select(User)
            .join(AuthSession, AuthSession.user_id == User.id)
            .where(
                AuthSession.id == session_id,
                User.id == user_id,
                AuthSession.revoked_at.is_(None),
                AuthSession.expires_at > datetime.now(UTC),
            )
        )
        return result.scalar_one_or_none()

    async def revoke(self, session_id: uuid.UUID) -> None:
        await self.session.execute(
            update(AuthSession)
            .where(AuthSession.id == session_id, AuthSession.revoked_at.is_(None))
            .values(revoked_at=datetime.now(UTC))
        )

    async def revoke_all(self, user_id: uuid.UUID, *, except_id: uuid.UUID | None = None) -> None:
        statement = update(AuthSession).where(
            AuthSession.user_id == user_id, AuthSession.revoked_at.is_(None)
        )
        if except_id is not None:
            statement = statement.where(AuthSession.id != except_id)
        await self.session.execute(statement.values(revoked_at=datetime.now(UTC)))

    async def delete_expired(self, user_id: uuid.UUID) -> None:
        await self.session.execute(
            delete(AuthSession).where(
                AuthSession.user_id == user_id,
                AuthSession.expires_at < datetime.now(UTC),
            )
        )

    async def delete_all_expired(self) -> int:
        result = await self.session.execute(
            delete(AuthSession).where(AuthSession.expires_at <= datetime.now(UTC))
        )
        return result.rowcount or 0
