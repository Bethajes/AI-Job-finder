import uuid
from collections.abc import Sequence
from datetime import UTC, datetime

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.company import Company
from app.models.job import Job, JobStatus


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


class CompanyRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_owned(self, owner_id: uuid.UUID) -> Sequence[Company]:
        result = await self.session.execute(
            select(Company).where(Company.owner_id == owner_id).order_by(Company.created_at)
        )
        return result.scalars().all()

    async def get_owned(self, company_id: uuid.UUID, owner_id: uuid.UUID) -> Company | None:
        result = await self.session.execute(
            select(Company).where(Company.id == company_id, Company.owner_id == owner_id)
        )
        return result.scalar_one_or_none()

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
