import uuid
from collections.abc import Sequence
from datetime import UTC, datetime

from sqlalchemy import ColumnElement, delete, func, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.company import Company
from app.models.company_follow import CompanyFollow
from app.models.company_team import CompanyMember
from app.models.job import Job, JobStatus
from app.models.user import User, UserRole


def escape_like(value: str) -> str:
    """Search text is not a pattern: `%` and `_` match themselves."""
    return value.replace("\\", "\\\\").replace("%", r"\%").replace("_", r"\_")


def _open_jobs():
    return (
        select(func.count(Job.id))
        .where(
            Job.company_id == Company.id,
            Job.status == JobStatus.published,
            Job.is_hidden.is_(False),
            or_(
                Job.application_deadline.is_(None),
                Job.application_deadline > datetime.now(UTC),
            ),
        )
        .correlate(Company)
        .scalar_subquery()
    )


def managed_by(user_id: uuid.UUID) -> ColumnElement[bool]:
    """Companies that the user owns or works for."""
    return or_(
        Company.owner_id == user_id,
        Company.id.in_(select(CompanyMember.company_id).where(CompanyMember.user_id == user_id)),
    )


class CompanyRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_owned(self, owner_id: uuid.UUID) -> Sequence[Company]:
        result = await self.session.execute(
            select(Company).where(Company.owner_id == owner_id).order_by(Company.created_at)
        )
        return result.scalars().all()

    async def list_managed(self, user_id: uuid.UUID) -> Sequence[Company]:
        result = await self.session.execute(
            select(Company).where(managed_by(user_id)).order_by(Company.created_at)
        )
        return result.scalars().all()

    async def get_managed(self, company_id: uuid.UUID, user_id: uuid.UUID) -> Company | None:
        result = await self.session.execute(
            select(Company).where(Company.id == company_id, managed_by(user_id))
        )
        return result.scalar_one_or_none()

    async def is_managed_by(self, company_id: uuid.UUID, user_id: uuid.UUID) -> bool:
        return await self.get_managed(company_id, user_id) is not None

    async def list_people(self, company: Company) -> Sequence[User]:
        """The owner first, then the members. Suspended accounts are left out."""
        result = await self.session.execute(
            select(User)
            .where(
                User.is_active.is_(True),
                or_(
                    User.id == company.owner_id,
                    User.id.in_(
                        select(CompanyMember.user_id).where(
                            CompanyMember.company_id == company.id
                        )
                    ),
                ),
            )
            .order_by((User.id == company.owner_id).desc(), User.created_at)
        )
        return result.scalars().all()

    async def slugs_like(self, slug: str) -> set[str]:
        result = await self.session.execute(
            select(Company.slug).where(
                or_(Company.slug == slug, Company.slug.like(f"{escape_like(slug)}-%"))
            )
        )
        return set(result.scalars().all())

    async def get_public(self, slug: str) -> tuple[Company, int] | None:
        result = await self.session.execute(
            select(Company, _open_jobs()).where(Company.slug == slug, Company.is_active.is_(True))
        )
        row = result.one_or_none()
        return (row[0], row[1]) if row else None

    async def is_public(self, company_id: uuid.UUID) -> bool:
        found = await self.session.scalar(
            select(Company.id).where(Company.id == company_id, Company.is_active.is_(True))
        )
        return found is not None

    # ── Following ───────────────────────────────────────────────────────

    async def list_followed(self, user_id: uuid.UUID) -> list[tuple[Company, int]]:
        """With the number of open jobs, last followed first."""
        result = await self.session.execute(
            select(Company, _open_jobs())
            .join(CompanyFollow, CompanyFollow.company_id == Company.id)
            .where(CompanyFollow.user_id == user_id, Company.is_active.is_(True))
            .order_by(CompanyFollow.created_at.desc(), Company.id)
        )
        return [(row[0], row[1]) for row in result.all()]

    async def count_followed(self, user_id: uuid.UUID, *, besides: uuid.UUID) -> int:
        count = await self.session.scalar(
            select(func.count())
            .select_from(CompanyFollow)
            .where(CompanyFollow.user_id == user_id, CompanyFollow.company_id != besides)
        )
        return count or 0

    async def follow(self, user_id: uuid.UUID, company_id: uuid.UUID) -> None:
        await self.session.execute(
            insert(CompanyFollow)
            .values(user_id=user_id, company_id=company_id)
            .on_conflict_do_nothing()
        )

    async def unfollow(self, user_id: uuid.UUID, company_id: uuid.UUID) -> None:
        await self.session.execute(
            delete(CompanyFollow).where(
                CompanyFollow.user_id == user_id, CompanyFollow.company_id == company_id
            )
        )

    async def list_followers(self, company_id: uuid.UUID) -> Sequence[User]:
        """Active job seekers who follow the company."""
        result = await self.session.execute(
            select(User)
            .join(CompanyFollow, CompanyFollow.user_id == User.id)
            .where(
                CompanyFollow.company_id == company_id,
                User.role == UserRole.job_seeker,
                User.is_active.is_(True),
            )
            .order_by(User.id)
        )
        return result.scalars().all()

    # ── Search ──────────────────────────────────────────────────────────

    async def search_public(
        self,
        *,
        q: str | None,
        industry: str | None,
        city: str | None,
        verified: bool | None,
        offset: int,
        limit: int,
    ) -> tuple[list[tuple[Company, int]], int]:
        conditions = [Company.is_active.is_(True)]
        if q:
            conditions.append(Company.name.ilike(f"%{escape_like(q)}%"))
        if industry:
            conditions.append(func.lower(Company.industry) == industry.lower())
        if city:
            conditions.append(func.lower(Company.city) == city.lower())
        if verified is not None:
            conditions.append(Company.is_verified.is_(verified))
        total = await self.session.scalar(select(func.count(Company.id)).where(*conditions))
        open_jobs = _open_jobs().label("open_jobs")
        result = await self.session.execute(
            select(Company, open_jobs)
            .where(*conditions)
            .order_by(open_jobs.desc(), Company.name, Company.id)
            .offset(offset)
            .limit(limit)
        )
        return [(row[0], row[1]) for row in result.all()], total or 0
