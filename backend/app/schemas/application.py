"""Pydantic schemas for the job application flow (Week 6)."""

import datetime as dt
import uuid
from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    computed_field,
    field_validator,
    model_validator,
)

from app.core.enums import EMPLOYER_STATUS_TRANSITIONS, ApplicationStatus

ApplicationStatusLiteral = Literal[
    "applied",
    "viewed",
    "shortlisted",
    "interviewed",
    "offered",
    "hired",
    "rejected",
    "withdrawn",
]

ApplicationSourceLiteral = Literal["web", "mobile", "api", "referral"]

SortByLiteral = Literal["applied_at", "status", "matching_skills"]
SortOrderLiteral = Literal["asc", "desc"]


def coerce_status(value: Any) -> Any:
    """Accept an ``ApplicationStatus`` member wherever a status literal goes.

    ORM instances can carry the enum in memory after updates; pydantic's
    Literal validator rejects str-enum members, so unwrap them early.
    """
    if isinstance(value, ApplicationStatus):
        return value.value
    return value


# ── Create (multipart/form-data body; resume arrives as UploadFile) ─


class Answer(BaseModel):
    """With the question as the applicant saw it."""

    model_config = ConfigDict(from_attributes=True)

    question: str = Field(max_length=200)
    answer: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)
    ]


class ApplicationCreate(BaseModel):
    job_id: uuid.UUID
    cover_letter: str | None = Field(None, max_length=5000)
    source: ApplicationSourceLiteral = "web"


# ── Update ──────────────────────────────────────────────────────────


InterviewPlace = Annotated[
    str | None,
    StringConstraints(strip_whitespace=True, max_length=300),
    AfterValidator(lambda place: place or None),
    Field(description="An address, a phone number or a link"),
]


class ApplicationStatusUpdate(BaseModel):
    """Employer-driven status change (+ optional notes / interview)."""

    status: ApplicationStatusLiteral
    employer_notes: str | None = Field(None, max_length=5000)
    interview_date: datetime | None = None
    interview_place: InterviewPlace = None

    @model_validator(mode="after")
    def validate_interview_date(self) -> "ApplicationStatusUpdate":
        if self.interview_date is not None and self.status != "interviewed":
            raise ValueError(
                "interview_date can only be set when moving to 'interviewed'"
            )
        if self.interview_place is not None and self.interview_date is None:
            raise ValueError("interview_place needs an interview_date")
        return self


class InterviewUpdate(BaseModel):
    """The new time and place. Both replace what was there."""

    interview_date: datetime
    interview_place: InterviewPlace = None


class InterviewConfirm(BaseModel):
    interview_date: datetime = Field(description="The time that the applicant saw")


class ApplicationsMove(BaseModel):
    """The same step for several applications. An interview needs its own time, and
    an offer its own decision, so those are made one by one."""

    application_ids: list[uuid.UUID] = Field(min_length=1, max_length=100)
    status: Literal["viewed", "shortlisted", "rejected"]


class ApplicationsMoved(BaseModel):
    changed: list[uuid.UUID]
    skipped: list[uuid.UUID] = Field(description="Their status does not allow this step")


class ApplicationNotesUpdate(BaseModel):
    employer_notes: str | None = Field(None, max_length=5000)


class ApplicationWithdraw(BaseModel):
    reason: str | None = Field(None, max_length=1000)


# ── Nested views ────────────────────────────────────────────────────


class ApplicationJobBrief(BaseModel):
    """Job card embedded in application responses."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    employment_type: str
    location: str | None = None
    is_remote: bool = False
    company_name: str = ""
    company_logo_url: str | None = None
    is_open: bool = False

    @model_validator(mode="before")
    @classmethod
    def flatten_company(cls, data: Any) -> Any:
        # Accept an ORM Job and pull company_name off the relationship.
        if hasattr(data, "company"):
            return {
                "id": data.id,
                "title": data.title,
                "employment_type": data.employment_type,
                "location": data.location,
                "is_remote": data.is_remote,
                "company_name": data.company.name,
                "company_logo_url": data.company.logo_url,
                "is_open": data.is_open,
            }
        return data


class ApplicantSummary(BaseModel):
    """Applicant identity + profile summary for employer views."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    email: str
    headline: str | None = None
    location: str | None = None
    experience_years: int | None = None
    photo_url: str | None = None

    @model_validator(mode="before")
    @classmethod
    def extract_profile(cls, data: Any) -> Any:
        # Accept an ORM User and pull the summary off job_seeker_profile.
        if hasattr(data, "job_seeker_profile"):
            profile = data.job_seeker_profile
            return {
                "id": data.id,
                "full_name": f"{data.first_name} {data.last_name}".strip(),
                "email": data.email,
                "headline": getattr(profile, "title", None) if profile else None,
                "location": getattr(profile, "city", None) if profile else None,
                "photo_url": profile.profile_picture_url if profile else None,
                "experience_years": (
                    getattr(profile, "experience_years", None) if profile else None
                ),
            }
        return data


# ── Response base ───────────────────────────────────────────────────


class _ApplicationFields(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    job_id: uuid.UUID
    applicant_id: uuid.UUID
    status: ApplicationStatusLiteral
    cover_letter: str | None = None
    answers: list[Answer] = Field(default_factory=list)
    # Download it from GET /applications/{id}/resume.
    resume_file_name: str | None = None
    additional_documents: list[Any] = Field(default_factory=list)
    source: ApplicationSourceLiteral = "web"
    applied_at: datetime
    updated_at: datetime
    viewed_at: datetime | None = None
    interview_date: datetime | None = None
    interview_place: str | None = None
    # When the applicant said that they will come.
    interview_confirmed_at: datetime | None = None
    # What the other side wrote and nobody on your side has seen.
    unread_messages: int = 0
    job: ApplicationJobBrief
    applicant: ApplicantSummary

    _coerce_status = field_validator("status", mode="before")(coerce_status)


class ApplicationEmployerView(_ApplicationFields):
    """Application in the employer's lists, with their private notes."""

    employer_notes: str | None = None
    # The applicant's skills that the job mentions.
    matching_skills: list[str] = []

    @computed_field(description="Statuses that the employer can move this application to")
    @property
    def next_statuses(self) -> list[ApplicationStatusLiteral]:
        allowed = EMPLOYER_STATUS_TRANSITIONS.get(ApplicationStatus(self.status), set())
        return [option.value for option in ApplicationStatus if option in allowed]


class ApplicationSeekerView(_ApplicationFields):
    """What the applicant sees. Never the employer's notes."""


class ApplicationSubmitted(ApplicationSeekerView):
    message: str


class StatusChange(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    status: ApplicationStatusLiteral
    changed_at: datetime

    _coerce_status = field_validator("status", mode="before")(coerce_status)


class ApplicationSeekerDetail(ApplicationSeekerView):
    status_changes: list[StatusChange]


class ApplicantProfile(BaseModel):
    """The parts of a profile that help to judge an application."""

    model_config = ConfigDict(from_attributes=True)

    bio: str | None = None
    skills: list[str] | None = None
    languages: list[dict[str, Any]] | None = None
    education: list[dict[str, Any]] | None = None
    work_experience: list[dict[str, Any]] | None = None


class ApplicationEmployerDetail(ApplicationEmployerView):
    status_changes: list[StatusChange]
    applicant_phone: str | None = None
    applicant_profile: ApplicantProfile | None = None

    @classmethod
    def from_application(cls, application: Any) -> "ApplicationEmployerDetail":
        applicant = application.applicant
        profile = applicant.job_seeker_profile
        return cls(
            **ApplicationEmployerView.model_validate(application).model_dump(
                exclude={"next_statuses"}
            ),
            status_changes=application.status_changes,
            applicant_phone=applicant.phone,
            applicant_profile=ApplicantProfile.model_validate(profile) if profile else None,
        )


# ── Statistics ──────────────────────────────────────────────────────


class ApplicantSummaryResponse(BaseModel):
    total: int
    active: int
    by_status: dict[str, int]


class DailyCount(BaseModel):
    date: dt.date
    count: int


class JobNumbers(BaseModel):
    id: uuid.UUID
    title: str
    views_count: int
    applications_count: int


class RecruitmentStatistics(BaseModel):
    total_jobs: int
    jobs_by_status: dict[str, int]
    total_views: int
    total_applications: int
    applications_by_status: dict[str, int]
    applications_last_30_days: list[DailyCount]
    top_jobs: list[JobNumbers]


# ── Paginated lists ─────────────────────────────────────────────────


class CompanyApplicationsListResponse(BaseModel):
    """GET /applications/company — employer pipeline."""

    items: list[ApplicationEmployerView]
    total: int
    page: int
    limit: int
    pages: int
    has_next: bool
    has_previous: bool
    filters: dict[str, Any] = Field(default_factory=dict)


class MyApplicationsListResponse(BaseModel):
    """GET /applications/me — job seeker history."""

    items: list[ApplicationSeekerView]
    total: int
    page: int
    limit: int
    pages: int
    has_next: bool
    has_previous: bool
    filters: dict[str, Any] = Field(default_factory=dict)


# ── Misc ────────────────────────────────────────────────────────────


class ApplicationActionResponse(BaseModel):
    id: uuid.UUID
    status: ApplicationStatusLiteral
    detail: str

    _coerce_status = field_validator("status", mode="before")(coerce_status)
