import uuid
from collections.abc import Sequence

from sqlalchemy import exists, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.application import Application
from app.models.resume import Resume


class ResumeRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_for_user(self, user_id: uuid.UUID) -> Sequence[Resume]:
        result = await self.session.execute(
            select(Resume)
            .where(Resume.user_id == user_id, Resume.removed_at.is_(None))
            .order_by(Resume.is_default.desc(), Resume.created_at.desc())
        )
        return result.scalars().all()

    async def get_for_user(self, resume_id: uuid.UUID, user_id: uuid.UUID) -> Resume | None:
        result = await self.session.execute(
            select(Resume).where(
                Resume.id == resume_id, Resume.user_id == user_id, Resume.removed_at.is_(None)
            )
        )
        return result.scalar_one_or_none()

    async def get_by_id(self, resume_id: uuid.UUID) -> Resume | None:
        return await self.session.get(Resume, resume_id)

    async def get_default(self, user_id: uuid.UUID) -> Resume | None:
        result = await self.session.execute(
            select(Resume).where(Resume.user_id == user_id, Resume.is_default.is_(True))
        )
        return result.scalar_one_or_none()

    async def get_made_from_profile(self, user_id: uuid.UUID) -> Resume | None:
        result = await self.session.execute(
            select(Resume).where(
                Resume.user_id == user_id,
                Resume.made_from_profile.is_(True),
                Resume.removed_at.is_(None),
            )
        )
        return result.scalar_one_or_none()

    async def count_for_user(self, user_id: uuid.UUID) -> int:
        result = await self.session.execute(
            select(func.count(Resume.id)).where(
                Resume.user_id == user_id, Resume.removed_at.is_(None)
            )
        )
        return result.scalar_one()

    async def clear_default(self, user_id: uuid.UUID) -> None:
        await self.session.execute(
            update(Resume)
            .where(Resume.user_id == user_id, Resume.is_default.is_(True))
            .values(is_default=False)
        )

    async def is_used(self, resume_id: uuid.UUID) -> bool:
        result = await self.session.execute(
            select(exists().where(Application.resume_id == resume_id))
        )
        return bool(result.scalar())

    async def storage_keys(self, user_id: uuid.UUID) -> list[str]:
        result = await self.session.execute(
            select(Resume.storage_key).where(Resume.user_id == user_id)
        )
        return list(result.scalars().all())
