"""Tells users what happened: in their notification list, by push and by email.

The functions named `announce_*` run as background tasks after the response has
been sent. They open their own database session and never raise: a broken mail
or push provider must not turn a request that succeeded into an error.
"""

import functools
import logging
import uuid
from collections import defaultdict
from collections.abc import Awaitable, Callable, Sequence
from typing import Any

from sqlalchemy import String, func, literal, or_, select
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core import fcm
from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core.enums import ApplicationStatus
from app.models.application import Application
from app.models.company import Company
from app.models.company_team import INVITATION_DAYS, CompanyInvitation
from app.models.device_token import DeviceToken, _hash_token
from app.models.job import Job
from app.models.job_seeker import JobSeekerProfile
from app.models.notification import Notification, NotificationType
from app.models.user import DEFAULT_NOTIFICATION_PREFERENCES, User, UserRole
from app.repositories.application_repository import ApplicationRepository
from app.repositories.company_repository import CompanyRepository
from app.repositories.notification_repository import DeviceTokenRepository
from app.repositories.saved_job_repository import SavedJobRepository
from app.repositories.saved_search_repository import SavedSearchRepository
from app.services.email_service import EmailService
from app.utils import email_templates
from app.utils.email_templates import STATUS_LABELS, VERIFICATION_REOPENED, VERIFICATION_RESULTS
from app.utils.translations import interview_time, t

logger = logging.getLogger(__name__)

email_service = EmailService()

MAX_ALERTS_PER_JOB = 500


def preferences_of(user: User) -> dict[str, Any]:
    return {**DEFAULT_NOTIFICATION_PREFERENCES, **(user.notification_preferences or {})}


class NotificationService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.devices = DeviceTokenRepository(session)

    async def notify(
        self,
        users: Sequence[User],
        *,
        type: NotificationType,
        title: str,
        body: str,
        values: dict[str, str],
        data: dict[str, uuid.UUID | str],
        push_preference: str | None = None,
    ) -> None:
        """Add to the list of each user, then push to the devices of those who
        allow it. `in_app` is the switch for push as a whole.

        `title` and `body` are texts of `translations.py`. Each user gets them in
        their own language, with `values` filled in."""
        payload = {key: str(value) for key, value in data.items()}
        self.session.add_all(
            Notification(
                user_id=user.id,
                type=type,
                title=t(user.language, title),
                body=t(user.language, body, **values),
                data=payload,
            )
            for user in users
        )
        await self.session.commit()

        reachable: dict[str, list[uuid.UUID]] = defaultdict(list)
        for user in users:
            allowed = preferences_of(user)
            if allowed["in_app"] and (push_preference is None or allowed[push_preference]):
                reachable[user.language].append(user.id)
        for language, user_ids in reachable.items():
            await self._push(
                await self.devices.get_active_tokens_for_users(user_ids),
                t(language, title),
                t(language, body, **values),
                {"type": type.value, **payload},
            )

    async def _push(self, tokens: list[str], title: str, body: str, data: dict[str, str]) -> None:
        if not tokens:
            return
        result = await fcm.send_push_notification(tokens, title, body, data)
        if result["invalid_tokens"]:
            await self.devices.deactivate_tokens(
                [_hash_token(token) for token in result["invalid_tokens"]]
            )
            await self.session.commit()

    async def save_device_token(
        self, user_id: uuid.UUID, token: str, device_type: str
    ) -> DeviceToken:
        return await self.devices.upsert_token(user_id, token, device_type)

    async def remove_device_token(self, user_id: uuid.UUID, token: str) -> bool:
        return await self.devices.delete_for_user(user_id, token)

    async def find_seekers_for(self, job: Job) -> Sequence[User]:
        """Active job seekers whose title or a skill appears in the job, and who
        are in the same place unless the job is remote."""
        text = " ".join([job.title, job.category or "", *(job.tags or []), *(job.requirements or [])])
        document = func.to_tsvector("english", text)
        wish = func.unnest(
            func.array_append(
                func.coalesce(JobSeekerProfile.skills, literal([], ARRAY(String))),
                JobSeekerProfile.title,
            )
        ).table_valued("value").render_derived(name="wish")
        query = func.plainto_tsquery("english", wish.c.value)
        statement = (
            select(User)
            .join(JobSeekerProfile, JobSeekerProfile.user_id == User.id)
            .where(
                User.role == UserRole.job_seeker,
                User.is_active.is_(True),
                select(literal(1)).select_from(wish).where(document.op("@@")(query)).exists(),
            )
            .order_by(User.last_login.desc().nullslast(), User.id)
            .limit(MAX_ALERTS_PER_JOB)
        )
        if not job.is_remote and job.location:
            city = func.lower(JobSeekerProfile.city)
            statement = statement.where(
                or_(
                    JobSeekerProfile.city.is_(None),
                    func.strpos(func.lower(literal(job.location)), city) > 0,
                )
            )
        users = (await self.session.execute(statement)).scalars().all()
        return [user for user in users if preferences_of(user)["new_jobs"]]


# ── Background tasks ────────────────────────────────────────────────


def _background[**P](task: Callable[P, Awaitable[None]]) -> Callable[P, Awaitable[None]]:
    @functools.wraps(task)
    async def run(*args: P.args, **kwargs: P.kwargs) -> None:
        try:
            await task(*args, **kwargs)
        except Exception:
            logger.exception("Notification task %s failed", task.__name__)

    return run


async def _email(user: User, message: tuple[str, str]) -> None:
    subject, html = message
    if not await email_service.send_email(to=user.email, subject=subject, html=html):
        logger.warning("Email to user %s was not sent", user.id)


async def _load_application(session: AsyncSession, application_id: uuid.UUID) -> Application | None:
    result = await session.execute(
        select(Application)
        .where(Application.id == application_id)
        .options(
            selectinload(Application.applicant),
            selectinload(Application.job).selectinload(Job.company).selectinload(Company.owner),
        )
    )
    return result.scalar_one_or_none()


@_background
async def announce_application(application_id: uuid.UUID) -> None:
    """A new application: confirm to the applicant and tell the employer."""
    async with AsyncSessionLocal() as session:
        application = await _load_application(session, application_id)
        if application is None:
            return
        applicant, job = application.applicant, application.job
        company = job.company
        people = await CompanyRepository(session).list_people(company)
        name = f"{applicant.first_name} {applicant.last_name}"
        ids = {"application_id": application.id, "job_id": job.id}
        service = NotificationService(session)
        await service.notify(
            [applicant],
            type=NotificationType.application_sent,
            title="Application sent",
            body="You applied for {job} at {company}.",
            values={"job": job.title, "company": company.name},
            data=ids,
            push_preference="application_updates",
        )
        await service.notify(
            people,
            type=NotificationType.new_application,
            title="New applicant",
            body="{name} applied for {job}.",
            values={"name": name, "job": job.title},
            data=ids,
            push_preference="application_updates",
        )
        await _email(
            applicant,
            email_templates.application_confirmation_html(
                applicant.language, applicant.first_name, job.title, company.name
            ),
        )
        for person in people:
            if preferences_of(person)["application_updates"]:
                await _email(
                    person,
                    email_templates.new_application_employer_html(
                        person.language, person.first_name, name, job.title
                    ),
                )


@_background
async def announce_application_status(application_id: uuid.UUID, status: ApplicationStatus) -> None:
    async with AsyncSessionLocal() as session:
        application = await _load_application(session, application_id)
        if application is None:
            return
        applicant, job = application.applicant, application.job
        language = applicant.language
        body = "Your application for {job} at {company} is now {status}."
        values = {
            "job": job.title,
            "company": job.company.name,
            "status": t(language, STATUS_LABELS[status.value]),
        }
        time = None
        if status == ApplicationStatus.INTERVIEWED and application.interview_date:
            time = interview_time(application.interview_date, language)
            body = "Your application for {job} at {company} is now {status}. Interview: {time}."
            values["time"] = time
            if application.interview_place:
                body = (
                    "Your application for {job} at {company} is now {status}. "
                    "Interview: {time}. Place: {place}"
                )
                values["place"] = application.interview_place
        await NotificationService(session).notify(
            [applicant],
            type=NotificationType.application_status,
            title="Application update",
            body=body,
            values=values,
            data={"application_id": application.id, "job_id": job.id, "status": status.value},
            push_preference="application_updates",
        )
        if preferences_of(applicant)["application_updates"]:
            await _email(
                applicant,
                email_templates.application_status_update_html(
                    language,
                    applicant.first_name,
                    job.title,
                    job.company.name,
                    status.value,
                    time,
                    application.interview_place if time else None,
                ),
            )


@_background
async def announce_message(application_id: uuid.UUID, from_applicant: bool) -> None:
    """Without the text: it may be private, and an administrator can remove it."""
    async with AsyncSessionLocal() as session:
        application = await _load_application(session, application_id)
        if application is None:
            return
        applicant, job = application.applicant, application.job
        if from_applicant:
            people = await CompanyRepository(session).list_people(job.company)
            name = f"{applicant.first_name} {applicant.last_name}"
        else:
            people = [applicant]
            name = job.company.name
        await NotificationService(session).notify(
            people,
            type=NotificationType.new_message,
            title="New message",
            body="{name} wrote to you about {job}.",
            values={"name": name, "job": job.title},
            data={"application_id": application.id, "job_id": job.id},
            push_preference="application_updates",
        )
        for person in people:
            if preferences_of(person)["application_updates"]:
                await _email(
                    person,
                    email_templates.new_message_html(
                        person.language,
                        person.first_name,
                        name,
                        job.title,
                        to_employer=from_applicant,
                    ),
                )


@_background
async def announce_interview(application_id: uuid.UUID, is_change: bool) -> None:
    """The employer set the time and place after the invitation, or changed them."""
    async with AsyncSessionLocal() as session:
        application = await _load_application(session, application_id)
        if application is None or application.interview_date is None:
            return
        applicant, job = application.applicant, application.job
        time = interview_time(application.interview_date, applicant.language)
        values = {"job": job.title, "company": job.company.name, "time": time}
        body = "Your interview for {job} at {company}: {time}."
        if application.interview_place:
            body = "Your interview for {job} at {company}: {time}. Place: {place}"
            values["place"] = application.interview_place
        await NotificationService(session).notify(
            [applicant],
            type=NotificationType.interview_changed,
            title="Your interview has changed" if is_change else "Your interview is planned",
            body=body,
            values=values,
            data={"application_id": application.id, "job_id": job.id},
            push_preference="application_updates",
        )
        if preferences_of(applicant)["application_updates"]:
            await _email(
                applicant,
                email_templates.interview_planned_html(
                    applicant.language,
                    applicant.first_name,
                    job.title,
                    job.company.name,
                    time,
                    application.interview_place,
                    is_change=is_change,
                ),
            )


@_background
async def announce_interview_confirmed(application_id: uuid.UUID) -> None:
    """No email: it is good news that needs nothing, and the reminder repeats it."""
    async with AsyncSessionLocal() as session:
        application = await _load_application(session, application_id)
        if application is None or application.interview_date is None:
            return
        applicant, job = application.applicant, application.job
        for user in await CompanyRepository(session).list_people(job.company):
            await NotificationService(session).notify(
                [user],
                type=NotificationType.interview_confirmed,
                title="Interview confirmed",
                body="{name} will come to the interview for {job}: {time}.",
                values={
                    "name": f"{applicant.first_name} {applicant.last_name}",
                    "job": job.title,
                    "time": interview_time(application.interview_date, user.language),
                },
                data={"application_id": application.id, "job_id": job.id},
                push_preference="application_updates",
            )


@_background
async def remind_of_interview(application_id: uuid.UUID) -> None:
    async with AsyncSessionLocal() as session:
        application = await _load_application(session, application_id)
        if application is None or application.interview_date is None:
            return
        applicant, job = application.applicant, application.job
        name = f"{applicant.first_name} {applicant.last_name}"
        people = await CompanyRepository(session).list_people(job.company)
        for user in [applicant, *people]:
            time = interview_time(application.interview_date, user.language)
            values = {"name": name, "job": job.title, "company": job.company.name, "time": time}
            body = "Interview with {name} for {job}: {time}."
            if user is applicant:
                body = "Your interview for {job} at {company}: {time}."
                if application.interview_place:
                    body = "Your interview for {job} at {company}: {time}. Place: {place}"
                    values["place"] = application.interview_place
            await NotificationService(session).notify(
                [user],
                type=NotificationType.interview_reminder,
                title="Interview soon",
                body=body,
                values=values,
                data={"application_id": application.id, "job_id": job.id},
                push_preference="application_updates",
            )
            if preferences_of(user)["application_updates"]:
                await _email(
                    user,
                    email_templates.interview_reminder_html(
                        user.language,
                        user.first_name,
                        job.title,
                        time,
                        company=job.company.name if user is applicant else None,
                        applicant=name,
                        place=application.interview_place,
                        is_confirmed=application.interview_confirmed_at is not None,
                    ),
                )


@_background
async def remind_of_saved_job(saved_job_id: uuid.UUID) -> None:
    async with AsyncSessionLocal() as session:
        saved = await SavedJobRepository(session).get_for_reminder(saved_job_id)
        if saved is None or saved.job.application_deadline is None:
            return
        job, user = saved.job, saved.user
        await NotificationService(session).notify(
            [user],
            type=NotificationType.saved_job_closing,
            title="A saved job closes soon",
            body="{job} at {company} takes applications until {time}.",
            values={
                "job": job.title,
                "company": job.company.name,
                "time": interview_time(job.application_deadline, user.language),
            },
            data={"job_id": job.id},
            push_preference="new_jobs",
        )


@_background
async def remind_of_closing_job(job_id: uuid.UUID) -> None:
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(Job).where(Job.id == job_id).options(selectinload(Job.company))
        )
        job = result.scalar_one_or_none()
        if job is None or job.application_deadline is None:
            return
        for user in await CompanyRepository(session).list_people(job.company):
            await NotificationService(session).notify(
                [user],
                type=NotificationType.own_job_closing,
                title="Your job closes soon",
                body=(
                    "{job} takes applications until {time}. Applicants so far: {count}. "
                    "You can still choose a later date."
                ),
                values={
                    "job": job.title,
                    "time": interview_time(job.application_deadline, user.language),
                    "count": str(job.applications_count),
                },
                data={"job_id": job.id},
                push_preference="application_updates",
            )


@_background
async def remind_of_waiting_applicants(company_id: uuid.UUID) -> None:
    async with AsyncSessionLocal() as session:
        company = await session.get(Company, company_id)
        count = await ApplicationRepository(session).count_waiting(company_id)
        if company is None or not count:
            return
        people = await CompanyRepository(session).list_people(company)
        await NotificationService(session).notify(
            people,
            type=NotificationType.applicants_waiting,
            title="Applicants are waiting",
            body="New applicants at {company} who have waited more than three days: {count}.",
            values={"company": company.name, "count": str(count)},
            data={"company_id": company.id},
            push_preference="application_updates",
        )
        for person in people:
            if preferences_of(person)["application_updates"]:
                await _email(
                    person,
                    email_templates.applicants_waiting_html(
                        person.language, person.first_name, company.name, count
                    ),
                )


@_background
async def announce_withdrawal(application_id: uuid.UUID) -> None:
    async with AsyncSessionLocal() as session:
        application = await _load_application(session, application_id)
        if application is None:
            return
        applicant, job = application.applicant, application.job
        await _email(
            applicant,
            email_templates.application_withdrawn_confirmation_html(
                applicant.language, applicant.first_name, job.title, job.company.name
            ),
        )


@_background
async def announce_new_job(job_id: uuid.UUID) -> None:
    """Alert the job seekers who saved a search that finds a newly published job,
    those who follow the company, and those whose profile it suits. Nobody is told twice."""
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(Job).where(Job.id == job_id).options(selectinload(Job.company))
        )
        job = result.scalar_one_or_none()
        if job is None or not job.is_open:
            return
        service = NotificationService(session)
        searching = await SavedSearchRepository(session).find_people_for(job.id)
        following = await CompanyRepository(session).list_followers(job.company_id)
        suited = await service.find_seekers_for(job)
        told: set[uuid.UUID] = set()
        for seekers in (searching, following, suited):
            new = [
                user
                for user in seekers
                if user.id not in told and preferences_of(user)["new_jobs"]
            ]
            told.update(user.id for user in new)
            if not new:
                continue
            await service.notify(
                new,
                type=NotificationType.new_job,
                title=(
                    "New job for your search"
                    if seekers is searching
                    else "New job at a company you follow"
                    if seekers is following
                    else "New job for you"
                ),
                body="{job} at {company}",
                values={"job": job.title, "company": job.company.name},
                data={"job_id": job.id},
            )


@_background
async def announce_company_verification(company_id: uuid.UUID, note: str | None) -> None:
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(Company).where(Company.id == company_id).options(selectinload(Company.owner))
        )
        company = result.scalar_one_or_none()
        if company is None:
            return
        owner = company.owner
        title, text = VERIFICATION_RESULTS.get(company.verification_status, VERIFICATION_REOPENED)
        await NotificationService(session).notify(
            [owner],
            type=NotificationType.company_verification,
            title=title,
            body="{company}: {note}" if note else text,
            values={"company": company.name, "note": note or ""},
            data={"company_id": company.id},
        )
        await _email(
            owner,
            email_templates.company_verification_result_html(
                owner.language, owner.first_name, company.name, company.verification_status, note
            ),
        )


@_background
async def announce_job_taken_down(job_id: uuid.UUID, note: str | None) -> None:
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(Job)
            .where(Job.id == job_id)
            .options(selectinload(Job.company).selectinload(Company.owner))
        )
        job = result.scalar_one_or_none()
        if job is None:
            return
        people = await CompanyRepository(session).list_people(job.company)
        await NotificationService(session).notify(
            people,
            type=NotificationType.job_moderated,
            title="Job taken down",
            body=(
                "A moderator took down {job}. Reason: {note}"
                if note
                else "A moderator took down {job}."
            ),
            values={"job": job.title, "note": note or ""},
            data={"job_id": job.id},
        )
        for person in people:
            await _email(
                person,
                email_templates.job_taken_down_html(
                    person.language, person.first_name, job.title, note
                ),
            )


@_background
async def send_company_invitation(invitation_id: uuid.UUID, inviter: str, language: str) -> None:
    """`language` is that of the inviter, for people without an account."""
    async with AsyncSessionLocal() as session:
        invitation = await session.scalar(
            select(CompanyInvitation)
            .where(CompanyInvitation.id == invitation_id)
            .options(selectinload(CompanyInvitation.company))
        )
        if invitation is None:
            return
        company = invitation.company
        account = await session.scalar(
            select(User).where(
                User.email == invitation.email,
                User.role == UserRole.employer,
                User.is_active.is_(True),
            )
        )
        if account is not None:
            await NotificationService(session).notify(
                [account],
                type=NotificationType.company_invitation,
                title="Invitation to a team",
                body="{inviter} invites you to work on the jobs of {company}.",
                values={"inviter": inviter, "company": company.name},
                data={"company_id": company.id},
            )
        subject, html = email_templates.company_invitation_html(
            account.language if account else language,
            settings.WEB_APP_URL,
            inviter,
            company.name,
            INVITATION_DAYS,
        )
        if not await email_service.send_email(to=invitation.email, subject=subject, html=html):
            logger.warning("The email for invitation %s was not sent", invitation.id)
