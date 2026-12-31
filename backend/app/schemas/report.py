import uuid
from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, StringConstraints, model_validator

from app.core.enums import ApplicationStatus
from app.models.job_report import ReportReason, ReportStatus

Text = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]


class JobReportCreate(BaseModel):
    reason: ReportReason
    details: Text | None = None

    @model_validator(mode="after")
    def other_needs_details(self) -> "JobReportCreate":
        if self.reason == ReportReason.other and not self.details:
            raise ValueError("Tell us what is wrong with this job")
        return self


class JobReportReview(BaseModel):
    status: Literal["resolved", "dismissed"]
    admin_notes: Text | None = None


class _Page(BaseModel):
    total: int
    page: int
    limit: int
    pages: int
    has_next: bool
    has_previous: bool


class JobReportView(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    reason: ReportReason
    details: str | None
    status: ReportStatus
    admin_notes: str | None
    reviewed_at: datetime | None
    created_at: datetime
    job_id: uuid.UUID
    job_title: str
    job_is_hidden: bool
    company_name: str
    reporter_email: str | None

    @model_validator(mode="before")
    @classmethod
    def flatten(cls, report: Any) -> Any:
        if isinstance(report, dict):
            return report
        own = ("id", "reason", "details", "status", "admin_notes", "reviewed_at", "created_at")
        return {
            **{name: getattr(report, name) for name in own},
            "job_id": report.job_id,
            "job_title": report.job.title,
            "job_is_hidden": report.job.is_hidden,
            "company_name": report.job.company.name,
            "reporter_email": report.reporter.email if report.reporter else None,
        }


class JobReportList(_Page):
    items: list[JobReportView]


class AdminApplicationItem(BaseModel):
    """Enough to watch the process. CV, letter and notes stay between the
    applicant and the employer."""

    id: uuid.UUID
    status: ApplicationStatus
    applied_at: datetime
    updated_at: datetime
    job_id: uuid.UUID
    job_title: str
    company_name: str
    applicant_name: str


class AdminApplicationList(_Page):
    items: list[AdminApplicationItem]
