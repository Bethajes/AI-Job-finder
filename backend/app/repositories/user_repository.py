import uuid
from collections.abc import Sequence
from datetime import UTC, datetime

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.company import Company
from app.models.job_seeker import JobSeekerProfile
from app.models.unsent_email import UnsentEmail
from app.models.user import User


class UserRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(
        self,
        *,
        email: str,
        phone: str | None,
        first_name: str,
        last_name: str,
        hashed_password: str,
        role: str = "job_seeker",
        language: str = "en",
        terms_version: str | None = None,
        terms_accepted_at: datetime | None = None,
    ) -> User:
        user = User(
            email=email.strip().lower(),
            phone=phone,
            first_name=first_name,
            last_name=last_name,
            hashed_password=hashed_password,
            role=role,
            language=language,
            terms_version=terms_version,
            terms_accepted_at=terms_accepted_at,
        )
        self.session.add(user)
        await self.session.flush()
        await self.session.refresh(user)
        return user

    async def get_by_id(self, user_id: uuid.UUID) -> User | None:
        result = await self.session.execute(
            select(User).where(User.id == user_id)
        )
        return result.scalar_one_or_none()

    async def get_by_email(self, email: str) -> User | None:
        result = await self.session.execute(
            select(User).where(User.email == email.strip().lower())
        )
        return result.scalar_one_or_none()

    async def get_by_phone(self, phone: str) -> User | None:
        result = await self.session.execute(select(User).where(User.phone == phone))
        return result.scalar_one_or_none()

    async def delete_by_id(self, user_id: uuid.UUID) -> None:
        """Delete in SQL so foreign keys cascade without loading every row."""
        email = select(User.email).where(User.id == user_id).scalar_subquery()
        await self.session.execute(delete(UnsentEmail).where(UnsentEmail.recipient == email))
        await self.session.execute(delete(User).where(User.id == user_id))

    async def image_urls(self, user_id: uuid.UUID) -> list[str]:
        """Profile photo and company logos, to remove along with the user."""
        photos = select(JobSeekerProfile.profile_picture_url).where(
            JobSeekerProfile.user_id == user_id
        )
        logos = select(Company.logo_url).where(Company.owner_id == user_id)
        result = await self.session.execute(photos.union_all(logos))
        return [url for url in result.scalars().all() if url]

    async def update(self, user: User, **fields) -> User:
        for key, value in fields.items():
            if hasattr(user, key):
                setattr(user, key, value)
        await self.session.flush()
        await self.session.refresh(user)
        return user

    async def delete(self, user: User) -> None:
        await self.session.delete(user)
        await self.session.flush()

    async def list_users(
        self,
        *,
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[Sequence[User], int]:
        count_result = await self.session.execute(select(func.count(User.id)))
        total = count_result.scalar_one()

        result = await self.session.execute(
            select(User).order_by(User.created_at.desc()).offset(offset).limit(limit)
        )
        users = result.scalars().all()
        return users, total

    async def update_last_login(self, user: User) -> User:
        user.last_login = datetime.now(UTC)
        await self.session.flush()
        await self.session.refresh(user)
        return user
