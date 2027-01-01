import enum
import uuid
from datetime import UTC, datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    JSON,
    Boolean,
    Computed,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import TSVECTOR, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.application import Application
    from app.models.company import Company
    from app.models.user import User


class EmploymentType(str, enum.Enum):
    full_time = "full-time"
    part_time = "part-time"
    contract = "contract"
    internship = "internship"
    # Kept for jobs created before `work_arrangement` existed.
    remote = "remote"


class ExperienceLevel(str, enum.Enum):
    entry = "entry"
    mid = "mid"
    senior = "senior"
    lead = "lead"


class WorkArrangement(str, enum.Enum):
    on_site = "on-site"
    hybrid = "hybrid"
    remote = "remote"


class EducationLevel(str, enum.Enum):
    """Lowest level of education that the employer asks for."""

    none = "none"
    high_school = "high-school"
    tvet = "tvet"  # technical and vocational certificate
    diploma = "diploma"
    bachelor = "bachelor"
    master = "master"
    doctorate = "doctorate"


class JobStatus(str, enum.Enum):
    draft = "draft"
    published = "published"
    closed = "closed"
    expired = "expired"


class Job(Base):
    __tablename__ = "jobs"
    __table_args__ = (
        Index("ix_jobs_company_id_status", "company_id", "status"),
        Index("ix_jobs_status_posted_date", "status", "posted_date"),
        Index("ix_jobs_category", "category"),
        # Week 5: full-text search + frequently filtered columns
        Index(
            "ix_jobs_search_vector",
            "search_vector",
            postgresql_using="gin",
        ),
        Index(
            "ix_jobs_title_trgm",
            "title",
            postgresql_using="gin",
            postgresql_ops={"title": "gin_trgm_ops"},
        ),
        Index("ix_jobs_industry", text("lower(industry)")),
        Index("ix_jobs_employment_type", "employment_type"),
        Index("ix_jobs_experience_level", "experience_level"),
        Index("ix_jobs_is_remote_status_posted_date", "is_remote", "status", "posted_date"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )

    # Core content
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    requirements: Mapped[list | None] = mapped_column(
        JSON, nullable=True, default=list
    )
    responsibilities: Mapped[list | None] = mapped_column(
        JSON, nullable=True, default=list
    )

    # What the employer asks everyone who applies, as a list of texts.
    questions: Mapped[list[str]] = mapped_column(
        JSON, nullable=False, default=list, server_default="[]"
    )

    # Employment details
    employment_type: Mapped[EmploymentType] = mapped_column(
        String(20), nullable=False
    )
    experience_level: Mapped[ExperienceLevel] = mapped_column(
        String(20), nullable=False, default=ExperienceLevel.entry
    )
    education_level: Mapped[EducationLevel | None] = mapped_column(String(20), nullable=True)
    vacancies: Mapped[int] = mapped_column(Integer, nullable=False, default=1, server_default="1")
    # Before tax, per month.
    salary_min: Mapped[Decimal | None] = mapped_column(
        Numeric(12, 2), nullable=True
    )
    salary_max: Mapped[Decimal | None] = mapped_column(
        Numeric(12, 2), nullable=True
    )
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="ETB")

    # Location
    location: Mapped[str | None] = mapped_column(String(255), nullable=True)
    region: Mapped[str | None] = mapped_column(String(100), nullable=True)
    work_arrangement: Mapped[WorkArrangement] = mapped_column(
        String(20), nullable=False, default=WorkArrangement.on_site, server_default="on-site"
    )
    # Always follows `work_arrangement`; older clients still read it.
    is_remote: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Full-text search (PostgreSQL generated column, kept in sync by the DB).
    # Weights: title='A', description='B', requirements='B', location='C'.
    search_vector = mapped_column(
        TSVECTOR,
        Computed(
            "setweight(to_tsvector('english', coalesce(title, '')), 'A') || "
            "setweight(to_tsvector('english', coalesce(description, '')), 'B') || "
            "setweight(to_tsvector('english', coalesce(requirements::text, '')), 'B') || "
            "setweight(to_tsvector('english', coalesce(location, '')), 'C')",
            persisted=True,
        ),
        nullable=True,
    )

    # Relationships
    company_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("companies.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    # Empty when a colleague who wrote the job deleted their account.
    posted_by_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )

    # Status & dates
    status: Mapped[JobStatus] = mapped_column(
        String(20), nullable=False, default=JobStatus.draft, index=True
    )
    application_deadline: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    posted_date: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, index=True
    )
    closing_date: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    # The deadline that the employer was reminded of. A new deadline gets a new reminder.
    reminded_deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Metadata / counters
    views_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    applications_count: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0
    )

    # Optional extras
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    industry: Mapped[str | None] = mapped_column(String(100), nullable=True)
    category: Mapped[str | None] = mapped_column(String(100), nullable=True)
    tags: Mapped[list | None] = mapped_column(JSON, nullable=True, default=list)

    # Week 8: moderation (hidden jobs are excluded from public listings).
    is_hidden: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    is_flagged: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    flagged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    admin_notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    company: Mapped["Company"] = relationship(
        "Company", back_populates="jobs"
    )
    posted_by: Mapped["User | None"] = relationship("User", viewonly=True)
    applications: Mapped[list["Application"]] = relationship(
        "Application", back_populates="job", passive_deletes=True
    )

    @property
    def is_open(self) -> bool:
        """Accepts applications. Needs `company` to be loaded."""
        return (
            self.status == JobStatus.published
            and not self.is_hidden
            and self.company.is_active
            and (self.application_deadline is None or self.application_deadline > datetime.now(UTC))
        )

    def __repr__(self) -> str:
        return f"<Job {self.title} ({self.status})>"
