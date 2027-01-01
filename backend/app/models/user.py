import enum
import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Any, Optional

from sqlalchemy import JSON, Boolean, DateTime, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.company import Company
    from app.models.job_seeker import JobSeekerProfile

DEFAULT_NOTIFICATION_PREFERENCES: dict[str, Any] = {
    "application_updates": True,
    "new_jobs": True,
    "marketing": False,
    "in_app": True,
}


class UserRole(str, enum.Enum):
    job_seeker = "job_seeker"
    employer = "employer"
    admin = "admin"


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    email: Mapped[str] = mapped_column(
        String(255), unique=True, index=True, nullable=False
    )
    phone: Mapped[str | None] = mapped_column(
        String(20), unique=True, index=True, nullable=True
    )
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        String(20), nullable=False, default=UserRole.job_seeker
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Of the emails and notifications: `en` or `am`. The apps keep it up to date.
    language: Mapped[str] = mapped_column(
        String(2), nullable=False, default="en", server_default="en"
    )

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
    last_login: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    email_verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    # The terms and the privacy policy that were accepted at the registration.
    # Empty for accounts from before there were any.
    terms_version: Mapped[str | None] = mapped_column(String(30))
    terms_accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Week 7: push notification preferences (JSON with sensible defaults)
    notification_preferences: Mapped[dict | None] = mapped_column(
        JSON, nullable=True
    )

    job_seeker_profile: Mapped[Optional["JobSeekerProfile"]] = relationship(
        "JobSeekerProfile", back_populates="user", uselist=False
    )
    companies: Mapped[list["Company"]] = relationship(
        "Company", back_populates="owner"
    )

    def __repr__(self) -> str:
        return f"<User {self.email}>"
