import uuid
from collections.abc import Sequence
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import ColumnElement, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import contains_eager, selectinload

from app.models.company import Company
from app.models.job import Job, JobStatus
from app.repositories.company_repository import escape_like, managed_by
from app.schemas.job import JobSearchFilters

# How alike words must be, from 0 to 1, when a search finds nothing exact.
MIN_SIMILARITY = 0.4


def contains(column: Any, value: str) -> ColumnElement[bool]:
    return column.ilike(f"%{escape_like(value)}%")


def publicly_listed() -> list[ColumnElement[bool]]:
    """What job seekers can find. Queries that use it must join Company.

    The deadline is checked here as well, because `status` only becomes
    `expired` when the periodic clean-up runs.
    """
    return [
        Job.status == JobStatus.published,
        Job.is_hidden.is_(False),
        Company.is_active.is_(True),
        or_(Job.application_deadline.is_(None), Job.application_deadline > datetime.now(UTC)),
    ]


class JobRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    # ── One job ─────────────────────────────────────────────────────

    async def create(self, **fields: Any) -> Job:
        job = Job(**fields)
        self.session.add(job)
        await self.session.flush()
        return job

    async def get_by_id(self, job_id: uuid.UUID) -> Job | None:
        result = await self.session.execute(
            select(Job)
            .where(Job.id == job_id)
            .options(selectinload(Job.company))
            .execution_options(populate_existing=True)
        )
        return result.scalar_one_or_none()

    async def update(self, job: Job, **fields: Any) -> Job:
        for key, value in fields.items():
            setattr(job, key, value)
        await self.session.flush()
        return job

    async def delete(self, job: Job) -> None:
        await self.session.delete(job)
        await self.session.flush()

    async def increment_views(self, job_id: uuid.UUID) -> None:
        await self.session.execute(
            update(Job)
            .where(Job.id == job_id)
            # Being looked at is not an edit, so `updated_at` stays.
            .values(views_count=Job.views_count + 1, updated_at=Job.updated_at)
            .execution_options(synchronize_session=False)
        )

    # ── Lists ───────────────────────────────────────────────────────

    async def search(
        self, filters: JobSearchFilters
    ) -> tuple[list[tuple[Job, float | None]], int, bool]:
        """Public search. Each row is (job, relevance), relevance only with `q`.

        When nothing contains the words, it looks for similar ones, to forgive
        typing mistakes and the many spellings of Ethiopian names. The last
        value says that this happened.
        """
        conditions = publicly_listed() + self._filters(filters)
        if not filters.q:
            return *await self._search(filters, conditions, None), False
        query = func.websearch_to_tsquery("english", filters.q)
        # Full-text search knows word forms; the pattern catches words that
        # are still being typed, and company names.
        matches = or_(
            Job.search_vector.op("@@")(query),
            contains(Job.title, filters.q),
            contains(Company.name, filters.q),
        )
        rank = func.ts_rank(Job.search_vector, query)
        rows, total = await self._search(filters, [*conditions, matches], rank)
        if total:
            return rows, total, False

        similarity = func.greatest(
            *(
                func.word_similarity(filters.q, func.coalesce(column, ""))
                for column in (Job.title, Company.name, Job.location)
            )
        )
        rows, total = await self._search(
            filters, [*conditions, similarity >= MIN_SIMILARITY], similarity
        )
        return rows, total, total > 0

    async def _search(
        self,
        filters: JobSearchFilters,
        conditions: list[ColumnElement[bool]],
        rank: ColumnElement[float] | None,
    ) -> tuple[list[tuple[Job, float | None]], int]:
        total = await self.session.scalar(
            select(func.count(Job.id)).join(Job.company).where(*conditions)
        )
        statement = (
            select(Job)
            .join(Job.company)
            .options(contains_eager(Job.company))
            .where(*conditions)
            .order_by(*self._order(filters, rank))
            .offset((filters.page - 1) * filters.limit)
            .limit(filters.limit)
        )
        if rank is None:
            jobs = (await self.session.execute(statement)).scalars().all()
            return [(job, None) for job in jobs], total or 0
        rows = (await self.session.execute(statement.add_columns(rank))).all()
        return [(row[0], float(row[1])) for row in rows], total or 0

    @staticmethod
    def _filters(filters: JobSearchFilters) -> list[ColumnElement[bool]]:
        conditions: list[ColumnElement[bool]] = []
        for column, values in (
            (Job.employment_type, filters.employment_type),
            (Job.experience_level, filters.experience_level),
            (Job.education_level, filters.education_level),
            (Job.work_arrangement, filters.work_arrangement),
        ):
            if values:
                conditions.append(column.in_(values))
        if filters.company_id:
            conditions.append(Job.company_id == filters.company_id)
        if filters.title:
            conditions.append(contains(Job.title, filters.title))
        if filters.company:
            conditions.append(contains(Company.name, filters.company))
        if filters.industry:
            conditions.append(func.lower(Job.industry) == filters.industry.lower())
        if filters.category:
            conditions.append(func.lower(Job.category) == filters.category.lower())
        if filters.location:
            conditions.append(
                or_(contains(Job.location, filters.location), contains(Job.region, filters.location))
            )
        # The advertised range has to overlap the wanted one. An open-ended
        # range counts with the end that it has.
        if filters.salary_min is not None:
            conditions.append(func.coalesce(Job.salary_max, Job.salary_min) >= filters.salary_min)
        if filters.salary_max is not None:
            conditions.append(func.coalesce(Job.salary_min, Job.salary_max) <= filters.salary_max)
        if filters.salary_min is not None or filters.salary_max is not None:
            conditions.append(Job.currency == filters.currency)
        if filters.is_remote is not None:
            conditions.append(Job.is_remote.is_(filters.is_remote))
        if filters.is_featured is not None:
            conditions.append(Job.is_featured.is_(filters.is_featured))
        if filters.days_ago is not None:
            conditions.append(
                Job.posted_date >= datetime.now(UTC) - timedelta(days=filters.days_ago)
            )
        return conditions

    @staticmethod
    def _order(filters: JobSearchFilters, rank: ColumnElement[float] | None) -> list[Any]:
        # The id makes the order total, so pages never repeat or skip a job.
        if filters.sort_by == "relevance":
            newest = Job.posted_date.desc().nullslast()
            return [rank.desc(), newest, Job.id] if rank is not None else [newest, Job.id]
        column = {
            "posted_date": Job.posted_date,
            "salary_max": Job.salary_max,
            "salary_min": Job.salary_min,
        }[filters.sort_by]
        descending = filters.sort_order == "desc"
        return [column.desc().nullslast() if descending else column.asc().nullslast(), Job.id]

    async def list_public(
        self, conditions: list[ColumnElement[bool]], *, offset: int, limit: int
    ) -> tuple[Sequence[Job], int]:
        total = await self.session.scalar(
            select(func.count(Job.id)).join(Job.company).where(*conditions)
        )
        result = await self.session.execute(
            select(Job)
            .join(Job.company)
            .options(contains_eager(Job.company))
            .where(*conditions)
            .order_by(Job.is_featured.desc(), Job.posted_date.desc().nullslast(), Job.id)
            .offset(offset)
            .limit(limit)
        )
        return result.scalars().all(), total or 0

    async def list_for_employer(
        self,
        user_id: uuid.UUID,
        *,
        company_id: uuid.UUID | None,
        status: str | None,
        q: str | None,
        offset: int,
        limit: int,
    ) -> tuple[Sequence[Job], int]:
        conditions: list[ColumnElement[bool]] = [managed_by(user_id)]
        if company_id:
            conditions.append(Job.company_id == company_id)
        if status:
            conditions.append(Job.status == status)
        if q:
            conditions.append(contains(Job.title, q))
        total = await self.session.scalar(
            select(func.count(Job.id)).join(Job.company).where(*conditions)
        )
        result = await self.session.execute(
            select(Job)
            .join(Job.company)
            .options(contains_eager(Job.company))
            .where(*conditions)
            .order_by(Job.created_at.desc(), Job.id)
            .offset(offset)
            .limit(limit)
        )
        return result.scalars().all(), total or 0

    async def find_related(self, job: Job, *, limit: int = 5) -> Sequence[Job]:
        """Open jobs of the same company first, then jobs with a similar title."""
        query = func.plainto_tsquery("english", job.title)
        same_company = Job.company_id == job.company_id
        result = await self.session.execute(
            select(Job)
            .join(Job.company)
            .options(contains_eager(Job.company))
            .where(
                *publicly_listed(),
                Job.id != job.id,
                same_company | Job.search_vector.op("@@")(query),
            )
            .order_by(
                same_company.desc(),
                func.ts_rank(Job.search_vector, query).desc(),
                Job.posted_date.desc().nullslast(),
            )
            .limit(limit)
        )
        return result.scalars().all()

    # ── Upkeep ──────────────────────────────────────────────────────

    async def expire_overdue_jobs(self) -> int:
        """Mark published jobs whose deadline has passed as expired."""
        now = datetime.now(UTC)
        result = await self.session.execute(
            update(Job)
            .where(Job.status == JobStatus.published, Job.application_deadline <= now)
            .values(status=JobStatus.expired, closing_date=now)
            .execution_options(synchronize_session=False)
        )
        return result.rowcount or 0

    async def claim_closing_reminders(self) -> Sequence[uuid.UUID]:
        """Jobs that close within two days, once for each deadline. Whoever published
        one just now still knows."""
        now = datetime.now(UTC)
        result = await self.session.execute(
            update(Job)
            .where(
                Job.status == JobStatus.published,
                Job.is_hidden.is_(False),
                Job.company_id.in_(select(Company.id).where(Company.is_active.is_(True))),
                Job.application_deadline > now,
                Job.application_deadline <= now + timedelta(days=2),
                Job.reminded_deadline.is_distinct_from(Job.application_deadline),
                Job.posted_date <= now - timedelta(hours=12),
            )
            .values(reminded_deadline=Job.application_deadline, updated_at=Job.updated_at)
            .returning(Job.id)
            .execution_options(synchronize_session=False)
        )
        return result.scalars().all()
