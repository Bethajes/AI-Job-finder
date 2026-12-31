import uuid
from collections.abc import Sequence
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import Select, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.enums import ApplicationStatus
from app.models.application import Application, ApplicationStatusChange
from app.models.company import Company
from app.models.job import Job, JobStatus
from app.models.user import User
from app.repositories.company_repository import escape_like, managed_by

# Eager-load everything responses and background tasks touch
# (job -> company -> owner, applicant -> profile) to avoid N+1 queries.
_LOAD_OPTIONS = (
    selectinload(Application.job)
    .selectinload(Job.company)
    .selectinload(Company.owner),
    selectinload(Application.applicant).selectinload(User.job_seeker_profile),
    selectinload(Application.resume),
)


class ApplicationRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    # ── CRUD ────────────────────────────────────────────────────────────

    async def create(self, **fields: Any) -> Application:
        application = Application(**fields)
        self.session.add(application)
        await self.session.flush()
        await self.session.refresh(application)
        return application

    async def get_by_id(self, application_id: uuid.UUID) -> Application | None:
        stmt = (
            select(Application)
            .where(Application.id == application_id)
            .options(*_LOAD_OPTIONS, selectinload(Application.status_changes))
            .execution_options(populate_existing=True)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_user_application_for_job(
        self, user_id: uuid.UUID, job_id: uuid.UUID
    ) -> Application | None:
        """Return the user's most recent application for a job (if any)."""
        result = await self.session.execute(
            select(Application)
            .where(
                Application.applicant_id == user_id,
                Application.job_id == job_id,
            )
            .order_by(Application.applied_at.desc(), Application.id.desc())
            .limit(1)
        )
        return result.scalar_one_or_none()

    async def update(self, application: Application, **fields: Any) -> Application:
        for key, value in fields.items():
            if hasattr(application, key):
                setattr(application, key, value)
        await self.session.flush()
        return application

    async def claim_interview_reminders(self) -> Sequence[uuid.UUID]:
        """Interviews within a day, once each. Someone who was invited in the last
        twelve hours still knows, so they are reminded later or not at all."""
        now = datetime.now(UTC)
        invited_recently = (
            select(ApplicationStatusChange.id)
            .where(
                ApplicationStatusChange.application_id == Application.id,
                ApplicationStatusChange.status == ApplicationStatus.INTERVIEWED,
                ApplicationStatusChange.changed_at > now - timedelta(hours=12),
            )
            .exists()
        )
        result = await self.session.execute(
            update(Application)
            .where(
                Application.status == ApplicationStatus.INTERVIEWED,
                Application.interview_date > now,
                Application.interview_date <= now + timedelta(days=1),
                Application.interview_reminded_at.is_(None),
                ~invited_recently,
            )
            # Nothing changed for the people who look at the application.
            .values(interview_reminded_at=now, updated_at=Application.updated_at)
            .returning(Application.id)
            .execution_options(synchronize_session=False)
        )
        return result.scalars().all()

    # ── Listings ────────────────────────────────────────────────────────

    async def list_for_applicant(
        self,
        *,
        applicant_id: uuid.UUID,
        status: ApplicationStatus | None = None,
        applied_after: datetime | None = None,
        applied_before: datetime | None = None,
        job_title: str | None = None,
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[Sequence[Application], int]:
        """All applications of one job seeker, newest first."""
        conditions: list[Any] = [Application.applicant_id == applicant_id]
        conditions.extend(
            self._common_filters(
                status=status,
                applied_after=applied_after,
                applied_before=applied_before,
            )
        )
        if job_title:
            conditions.append(Application.job.has(Job.title.ilike(f"%{escape_like(job_title)}%")))

        total = await self._count(*conditions)

        result = await self.session.execute(
            select(Application)
            .where(*conditions)
            .options(*_LOAD_OPTIONS)
            .order_by(Application.applied_at.desc(), Application.id)
            .offset(offset)
            .limit(limit)
        )
        return result.scalars().all(), total

    async def list_for_employer(
        self,
        *,
        user_id: uuid.UUID,
        company_id: uuid.UUID | None = None,
        job_id: uuid.UUID | None = None,
        status: ApplicationStatus | None = None,
        applicant: str | None = None,
        applied_after: datetime | None = None,
        applied_before: datetime | None = None,
        sort_by: str = "applied_at",
        sort_order: str = "desc",
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[Sequence[Application], int]:
        """Applications to the jobs of every company of one employer."""
        conditions = [Application.job_id.in_(self._jobs_of(user_id, company_id))]
        if job_id is not None:
            conditions.append(Application.job_id == job_id)
        if applicant:
            pattern = f"%{escape_like(applicant)}%"
            full_name = User.first_name + " " + User.last_name
            conditions.append(
                Application.applicant.has(full_name.ilike(pattern) | User.email.ilike(pattern))
            )
        conditions.extend(
            self._common_filters(
                status=status, applied_after=applied_after, applied_before=applied_before
            )
        )
        total = await self._count(*conditions)
        key = Application.status if sort_by == "status" else Application.applied_at
        result = await self.session.execute(
            select(Application)
            .where(*conditions)
            .options(*_LOAD_OPTIONS)
            .order_by(key.asc() if sort_order == "asc" else key.desc(), Application.id)
            .offset(offset)
            .limit(limit)
        )
        return result.scalars().all(), total

    # ── Statistics ──────────────────────────────────────────────────────

    async def count_by_status(self, *conditions: Any) -> dict[str, int]:
        """Every status, including those with no applications."""
        result = await self.session.execute(
            select(Application.status, func.count(Application.id))
            .where(*conditions)
            .group_by(Application.status)
        )
        counts = {str(status): count for status, count in result.all()}
        return {status.value: counts.get(status.value, 0) for status in ApplicationStatus}

    async def statistics_for_owner(
        self, user_id: uuid.UUID, company_id: uuid.UUID | None
    ) -> dict[str, Any]:
        jobs = self._jobs_of(user_id, company_id)
        job_rows = await self.session.execute(
            select(Job.status, func.count(Job.id), func.coalesce(func.sum(Job.views_count), 0))
            .where(Job.id.in_(jobs))
            .group_by(Job.status)
        )
        jobs_by_status: dict[str, int] = {status.value: 0 for status in JobStatus}
        views = 0
        for status, count, viewed in job_rows.all():
            jobs_by_status[str(status)] = count
            views += viewed
        since = datetime.now(UTC) - timedelta(days=30)
        day = func.date_trunc("day", Application.applied_at, "UTC").label("day")
        daily = await self.session.execute(
            select(day, func.count(Application.id))
            .where(Application.job_id.in_(jobs), Application.applied_at >= since)
            .group_by(day)
            .order_by(day)
        )
        top = await self.session.execute(
            select(Job.id, Job.title, Job.views_count, Job.applications_count)
            .where(Job.id.in_(jobs), Job.applications_count > 0)
            .order_by(Job.applications_count.desc(), Job.title)
            .limit(5)
        )
        by_status = await self.count_by_status(Application.job_id.in_(jobs))
        return {
            "jobs_by_status": jobs_by_status,
            "total_jobs": sum(jobs_by_status.values()),
            "total_views": views,
            "applications_by_status": by_status,
            "total_applications": sum(by_status.values()),
            "applications_last_30_days": [
                {"date": moment.date(), "count": count} for moment, count in daily.all()
            ],
            "top_jobs": [dict(row._mapping) for row in top.all()],
        }

    # ── Writes besides the application itself ───────────────────────────

    async def record_status(self, application_id: uuid.UUID, status: ApplicationStatus) -> None:
        self.session.add(ApplicationStatusChange(application_id=application_id, status=status))
        await self.session.flush()

    async def change_job_applications_count(self, job_id: uuid.UUID, by: int) -> None:
        await self.session.execute(
            update(Job)
            .where(Job.id == job_id)
            .values(
                applications_count=func.greatest(Job.applications_count + by, 0),
                updated_at=Job.updated_at,
            )
            .execution_options(synchronize_session=False)
        )

    @staticmethod
    def _jobs_of(user_id: uuid.UUID, company_id: uuid.UUID | None) -> Select:
        jobs = select(Job.id).join(Company).where(managed_by(user_id))
        return jobs.where(Company.id == company_id) if company_id else jobs

    # ── Helpers ─────────────────────────────────────────────────────────

    @staticmethod
    def _common_filters(
        *,
        status: ApplicationStatus | None = None,
        applied_after: datetime | None = None,
        applied_before: datetime | None = None,
    ) -> list[Any]:
        conditions: list[Any] = []
        if status is not None:
            conditions.append(Application.status == status)
        if applied_after is not None:
            conditions.append(Application.applied_at >= applied_after)
        if applied_before is not None:
            conditions.append(Application.applied_at <= applied_before)
        return conditions

    async def _count(self, *conditions: Any) -> int:
        result = await self.session.execute(
            select(func.count(Application.id)).where(*conditions)
        )
        return result.scalar_one()
