import uuid
from typing import Any

from sqlalchemy import Select, case, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.application import Application, ApplicationStatusChange
from app.models.application_message import ApplicationMessage, MessageBlock, MessageReport
from app.models.auth_session import AuthSession
from app.models.company import Company
from app.models.company_follow import CompanyFollow
from app.models.company_team import CompanyMember
from app.models.device_token import DeviceToken
from app.models.job import Job
from app.models.job_report import JobReport
from app.models.job_seeker import JobSeekerProfile
from app.models.notification import Notification
from app.models.resume import Resume
from app.models.saved_job import SavedJob
from app.models.saved_search import SavedSearch
from app.models.user import User

Rows = list[dict[str, Any]]


class PersonalDataRepository:
    """Everything that is kept about one person. Each query names its columns, so
    that secrets and the private notes of others never slip in with a new column.

    `tests/test_personal_data.py` fails when a new table refers to a user and is
    neither here nor on its list of exceptions."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def _rows(self, statement: Select[Any]) -> Rows:
        result = await self.session.execute(statement)
        return [dict(row) for row in result.mappings()]

    async def collect(self, user_id: uuid.UUID) -> dict[str, Rows]:
        about_job = (Job.title.label("job"), Company.name.label("company"))
        queries: dict[str, Select[Any]] = {
            "account": select(
                User.id,
                User.email,
                User.email_verified_at,
                User.phone,
                User.first_name,
                User.last_name,
                User.role,
                User.language,
                User.notification_preferences,
                User.created_at,
                User.last_login,
                User.terms_version,
                User.terms_accepted_at,
            ).where(User.id == user_id),
            "profile": select(
                JobSeekerProfile.title,
                JobSeekerProfile.bio,
                JobSeekerProfile.skills,
                JobSeekerProfile.languages,
                JobSeekerProfile.experience_years,
                JobSeekerProfile.education,
                JobSeekerProfile.work_experience,
                JobSeekerProfile.city,
                JobSeekerProfile.country,
                JobSeekerProfile.address,
                JobSeekerProfile.profile_picture_url,
                JobSeekerProfile.created_at,
                JobSeekerProfile.updated_at,
            ).where(JobSeekerProfile.user_id == user_id),
            "cvs": select(
                Resume.id,
                Resume.file_name,
                Resume.size_bytes,
                Resume.is_default,
                Resume.made_from_profile,
                Resume.created_at,
                Resume.removed_at,
            )
            .where(Resume.user_id == user_id)
            .order_by(Resume.created_at),
            "applications": select(
                Application.id,
                *about_job,
                Application.status,
                Application.cover_letter,
                Application.answers,
                Application.resume_id.label("cv_id"),
                Application.applied_at,
                Application.interview_date,
                Application.interview_place,
                Application.interview_confirmed_at,
                Application.ip_address,
            )
            .join(Application.job)
            .join(Job.company)
            .where(Application.applicant_id == user_id)
            .order_by(Application.applied_at),
            "application_history": select(
                ApplicationStatusChange.application_id,
                ApplicationStatusChange.status,
                ApplicationStatusChange.changed_at,
            )
            .join(Application, Application.id == ApplicationStatusChange.application_id)
            .where(Application.applicant_id == user_id)
            .order_by(ApplicationStatusChange.changed_at),
            # Both sides of an applicant's conversations. Of an employer only what
            # they wrote: the rest belongs to the applicants.
            "messages": select(
                ApplicationMessage.application_id,
                *about_job,
                (ApplicationMessage.sender_id == user_id).label("sent_by_me"),
                case(
                    (ApplicationMessage.removed_at.is_(None), ApplicationMessage.body)
                ).label("text"),
                ApplicationMessage.created_at,
                ApplicationMessage.removed_at,
            )
            .join(Application, Application.id == ApplicationMessage.application_id)
            .join(Application.job)
            .join(Job.company)
            .where(
                or_(Application.applicant_id == user_id, ApplicationMessage.sender_id == user_id)
            )
            .order_by(ApplicationMessage.created_at),
            "saved_jobs": select(*about_job, SavedJob.created_at, SavedJob.is_active)
            .join(Job, Job.id == SavedJob.job_id)
            .join(Job.company)
            .where(SavedJob.user_id == user_id),
            "saved_searches": select(SavedSearch.filters, SavedSearch.created_at).where(
                SavedSearch.user_id == user_id
            ),
            "followed_companies": select(
                Company.name.label("company"), CompanyFollow.created_at
            )
            .join(Company, Company.id == CompanyFollow.company_id)
            .where(CompanyFollow.user_id == user_id),
            "blocked_companies": select(Company.name.label("company"), MessageBlock.created_at)
            .join(Company, Company.id == MessageBlock.company_id)
            .where(MessageBlock.applicant_id == user_id, MessageBlock.by_applicant.is_(True)),
            "own_companies": select(
                Company.name,
                Company.description,
                Company.industry,
                Company.company_size,
                Company.website,
                Company.city,
                Company.country,
                Company.address,
                Company.registration_number,
                Company.created_at,
            ).where(Company.owner_id == user_id),
            "company_teams": select(Company.name.label("company"), CompanyMember.created_at)
            .join(Company, Company.id == CompanyMember.company_id)
            .where(CompanyMember.user_id == user_id),
            "jobs_written": select(*about_job, Job.status, Job.created_at)
            .join(Job.company)
            .where(Job.posted_by_id == user_id)
            .order_by(Job.created_at),
            "reported_jobs": select(
                *about_job, JobReport.reason, JobReport.details, JobReport.created_at
            )
            .join(Job, Job.id == JobReport.job_id)
            .join(Job.company)
            .where(JobReport.reporter_id == user_id),
            "reported_messages": select(
                MessageReport.reason, MessageReport.details, MessageReport.created_at
            ).where(MessageReport.reporter_id == user_id),
            "notifications": select(
                Notification.title,
                Notification.body,
                Notification.created_at,
                Notification.read_at,
            )
            .where(Notification.user_id == user_id)
            .order_by(Notification.created_at),
            "sign_ins": select(
                AuthSession.user_agent.label("device"),
                AuthSession.created_at,
                AuthSession.expires_at,
                AuthSession.revoked_at,
            )
            .where(AuthSession.user_id == user_id)
            .order_by(AuthSession.created_at),
            "push_devices": select(
                DeviceToken.device_type, DeviceToken.is_active, DeviceToken.created_at
            ).where(DeviceToken.user_id == user_id),
        }
        return {name: await self._rows(query) for name, query in queries.items()}
