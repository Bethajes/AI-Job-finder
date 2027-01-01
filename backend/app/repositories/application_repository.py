import uuid
from collections.abc import Sequence
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import (
    ColumnElement,
    Select,
    Text,
    and_,
    case,
    cast,
    func,
    literal,
    or_,
    select,
    update,
)
from sqlalchemy.dialects.postgresql import JSONB, JSONPATH, aggregate_order_by
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.enums import ApplicationStatus
from app.models.application import Application, ApplicationStatusChange
from app.models.company import Company
from app.models.job import Job, JobStatus
from app.models.job_seeker import JobSeekerProfile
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

MAX_SEARCH_WORDS = 8
# How long a new applicant waits before the employer is reminded.
WAITING_AFTER = timedelta(days=3)


def _values_of(entries: Any) -> ColumnElement[str]:
    """What a person wrote in a list of entries, without the names of the fields."""
    written = cast(entries, Text)
    return case(
        # PostgreSQL can't read this one character, and one profile must not
        # break the search for everyone.
        (written.contains(r"\u0000", autoescape=True), ""),
        else_=cast(
            func.jsonb_path_query_array(cast(entries, JSONB), cast("$[*].*", JSONPATH)), Text
        ),
    )


def _found_in_applicant(search: str) -> ColumnElement[bool]:
    """Every word is somewhere in the name, the email address or the profile."""
    texts = (
        User.first_name,
        User.last_name,
        User.email,
        JobSeekerProfile.title,
        JobSeekerProfile.bio,
        func.array_to_string(JobSeekerProfile.skills, " "),
        _values_of(JobSeekerProfile.work_experience),
        _values_of(JobSeekerProfile.education),
    )
    words = [f"%{escape_like(word)}%" for word in search.split()[:MAX_SEARCH_WORDS]]
    people = (
        select(User.id)
        .outerjoin(JobSeekerProfile, JobSeekerProfile.user_id == User.id)
        .where(
            User.id == Application.applicant_id,
            and_(*(or_(*(text.ilike(word) for text in texts)) for word in words)),
        )
    )
    return people.correlate(Application).exists()


def _matching_skills() -> Any:
    """The applicant's skills that the job mentions, in their own order. The same
    rule as for recommended jobs, so both sides see the same skills."""
    skill = func.unnest(JobSeekerProfile.skills).table_valued(
        "value", with_ordinality="position", name="skill"
    ).render_derived()
    return (
        select(func.array_agg(aggregate_order_by(skill.c.value, skill.c.position)))
        .select_from(JobSeekerProfile)
        .join(skill, literal(True))
        .join(Job, Job.id == Application.job_id)
        .where(
            JobSeekerProfile.user_id == Application.applicant_id,
            Job.search_vector.op("@@")(func.plainto_tsquery("english", skill.c.value)),
        )
        .correlate(Application)
        .scalar_subquery()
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

    async def lock(self, application_id: uuid.UUID) -> None:
        """Nobody else changes it until this transaction ends. Read it after this."""
        await self.session.execute(
            select(Application.id).where(Application.id == application_id).with_for_update()
        )

    async def lock_for_employer(
        self, user_id: uuid.UUID, ids: Sequence[uuid.UUID]
    ) -> Sequence[Application]:
        """Those of these applications that this employer manages, as they are now."""
        result = await self.session.execute(
            select(Application)
            .where(Application.id.in_(ids), Application.job_id.in_(self._jobs_of(user_id, None)))
            # Always in the same order, so that two people can't wait for each other.
            .order_by(Application.id)
            .with_for_update(of=Application)
            .execution_options(populate_existing=True)
        )
        return result.scalars().all()

    async def claim_interview_reminders(self) -> Sequence[uuid.UUID]:
        """Interviews within a day, once each. Someone who was told in the last
        twelve hours still knows, so they are reminded later or not at all."""
        now = datetime.now(UTC)
        result = await self.session.execute(
            update(Application)
            .where(
                Application.status == ApplicationStatus.INTERVIEWED,
                Application.interview_date > now,
                Application.interview_date <= now + timedelta(days=1),
                Application.interview_reminded_at.is_(None),
                or_(
                    Application.interview_set_at.is_(None),
                    Application.interview_set_at <= now - timedelta(hours=12),
                ),
            )
            # Nothing changed for the people who look at the application.
            .values(interview_reminded_at=now, updated_at=Application.updated_at)
            .returning(Application.id)
            .execution_options(synchronize_session=False)
        )
        return result.scalars().all()

    def _waiting(self, now: datetime) -> list[Any]:
        """Applications that are still new after three days."""
        return [
            Application.status == ApplicationStatus.APPLIED,
            Application.applied_at <= now - WAITING_AFTER,
        ]

    async def claim_waiting_reminders(self) -> Sequence[uuid.UUID]:
        """Companies with waiting applicants, at most once a week and only when
        somebody is waiting whom no reminder has counted yet. Applications older than
        a month are left alone, so that an old company is not woken up by this."""
        now = datetime.now(UTC)
        not_counted = (
            select(Application.id)
            .join(Job, Job.id == Application.job_id)
            .where(
                Job.company_id == Company.id,
                *self._waiting(now),
                Application.applied_at > now - timedelta(days=30),
                or_(
                    Company.applicants_reminded_at.is_(None),
                    Application.applied_at > Company.applicants_reminded_at - WAITING_AFTER,
                ),
            )
            .correlate(Company)
            .exists()
        )
        result = await self.session.execute(
            update(Company)
            .where(
                Company.is_active.is_(True),
                or_(
                    Company.applicants_reminded_at.is_(None),
                    Company.applicants_reminded_at <= now - timedelta(days=7),
                ),
                not_counted,
            )
            .values(applicants_reminded_at=now, updated_at=Company.updated_at)
            .returning(Company.id)
            .execution_options(synchronize_session=False)
        )
        return result.scalars().all()

    async def count_waiting(self, company_id: uuid.UUID) -> int:
        count = await self.session.scalar(
            select(func.count(Application.id))
            .join(Job, Job.id == Application.job_id)
            .where(Job.company_id == company_id, *self._waiting(datetime.now(UTC)))
        )
        return count or 0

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
        search: str | None = None,
        city: str | None = None,
        min_experience: int | None = None,
        applied_after: datetime | None = None,
        applied_before: datetime | None = None,
        upcoming_interviews: bool = False,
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
        if search and search.strip():
            conditions.append(_found_in_applicant(search))
        profile_conditions = []
        if city:
            profile_conditions.append(func.lower(JobSeekerProfile.city) == city.strip().lower())
        if min_experience is not None:
            profile_conditions.append(JobSeekerProfile.experience_years >= min_experience)
        if profile_conditions:
            conditions.append(
                Application.applicant.has(User.job_seeker_profile.has(and_(*profile_conditions)))
            )
        conditions.extend(
            self._common_filters(
                status=status, applied_after=applied_after, applied_before=applied_before
            )
        )
        if upcoming_interviews:
            # The one that is going on now is still of interest.
            since = datetime.now(UTC) - timedelta(hours=1)
            conditions += [
                Application.status == ApplicationStatus.INTERVIEWED,
                Application.interview_date > since,
            ]
        total = await self._count(*conditions)
        key: Any = {
            "status": Application.status,
            "interview_date": Application.interview_date,
            "matching_skills": func.coalesce(func.cardinality(_matching_skills()), 0),
        }.get(sort_by, Application.applied_at)
        result = await self.session.execute(
            select(Application)
            .where(*conditions)
            .options(*_LOAD_OPTIONS)
            .order_by(
                key.asc() if sort_order == "asc" else key.desc(),
                Application.applied_at.desc(),
                Application.id,
            )
            .offset(offset)
            .limit(limit)
        )
        return result.scalars().all(), total

    async def matching_skills(self, ids: Sequence[uuid.UUID]) -> dict[uuid.UUID, list[str]]:
        result = await self.session.execute(
            select(Application.id, _matching_skills()).where(Application.id.in_(ids))
        )
        return {application_id: skills or [] for application_id, skills in result.all()}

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
