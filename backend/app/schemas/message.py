"""Messages inside an application, and reports about them."""

import uuid
from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import AfterValidator, BaseModel, StringConstraints, model_validator

from app.models.application_message import ApplicationMessage, MessageReportReason
from app.models.job_report import ReportStatus
from app.schemas.report import Text, _Page
from app.utils.insults import refuse_insults


class MessageCreate(BaseModel):
    body: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=2000),
        AfterValidator(refuse_insults),
    ]


class MessageView(BaseModel):
    id: uuid.UUID
    # Empty when an administrator removed the message.
    body: str | None
    is_removed: bool
    from_applicant: bool
    # Empty when that person's account no longer exists.
    sender_name: str | None
    read_at: datetime | None
    created_at: datetime
    # Whether your side reported it. The side that wrote it is not told.
    is_reported: bool

    @classmethod
    def for_viewer(cls, message: ApplicationMessage, *, is_applicant: bool) -> "MessageView":
        sender = message.sender
        return cls(
            id=message.id,
            body=None if message.removed_at else message.body,
            is_removed=message.removed_at is not None,
            from_applicant=message.from_applicant,
            sender_name=f"{sender.first_name} {sender.last_name}" if sender else None,
            read_at=message.read_at,
            created_at=message.created_at,
            is_reported=message.from_applicant != is_applicant and message.report is not None,
        )


class MessageList(_Page):
    items: list[MessageView]
    can_write: bool
    # Whether your side blocked the other. The other side is not told.
    is_blocked: bool


class MessageReportCreate(BaseModel):
    reason: MessageReportReason
    details: Text | None = None

    @model_validator(mode="after")
    def other_needs_details(self) -> "MessageReportCreate":
        if self.reason == MessageReportReason.other and not self.details:
            raise ValueError("Tell us what is wrong with this message")
        return self


class MessageReportReview(BaseModel):
    status: Literal["resolved", "dismissed"]
    admin_notes: Text | None = None
    remove_message: bool = False

    @model_validator(mode="after")
    def removing_resolves(self) -> "MessageReportReview":
        if self.remove_message and self.status != "resolved":
            raise ValueError("A message can only be removed when the report is resolved")
        return self


class MessageReportView(BaseModel):
    """The reported message alone. The rest of the conversation stays private."""

    id: uuid.UUID
    reason: MessageReportReason
    details: str | None
    status: ReportStatus
    admin_notes: str | None
    reviewed_at: datetime | None
    created_at: datetime
    message: str
    message_sent_at: datetime
    message_is_removed: bool
    from_applicant: bool
    sender_email: str | None
    reporter_email: str | None
    job_title: str
    company_name: str

    @model_validator(mode="before")
    @classmethod
    def flatten(cls, report: Any) -> Any:
        if isinstance(report, dict):
            return report
        own = ("id", "reason", "details", "status", "admin_notes", "reviewed_at", "created_at")
        message = report.message
        job = message.application.job
        return {
            **{name: getattr(report, name) for name in own},
            "message": message.body,
            "message_sent_at": message.created_at,
            "message_is_removed": message.removed_at is not None,
            "from_applicant": message.from_applicant,
            "sender_email": message.sender.email if message.sender else None,
            "reporter_email": report.reporter.email if report.reporter else None,
            "job_title": job.title,
            "company_name": job.company.name,
        }


class MessageReportList(_Page):
    items: list[MessageReportView]
