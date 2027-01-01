import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    HttpUrl,
    StringConstraints,
    TypeAdapter,
    field_validator,
)

from app.core.enums import VerificationStatus
from app.utils.insults import refuse_insults

CompanySize = Literal["1-10", "11-50", "51-200", "201-500", "501-1000", "1000+"]


def _web_address(value: str | None) -> str | None:
    """Accept `example.et` as people type it; only http(s) is allowed."""
    if value is None or not value.strip():
        return None
    value = value.strip()
    if "://" not in value and not value.lower().startswith(("javascript:", "data:")):
        value = f"https://{value}"
    address = str(TypeAdapter(HttpUrl).validate_python(value))
    if len(address) > 255:
        raise ValueError("The address is too long")
    return address


def _text(max_length: int, min_length: int = 0) -> StringConstraints:
    return StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length)


Name = Annotated[str, _text(255, min_length=2), AfterValidator(refuse_insults)]
Short = Annotated[str, _text(100)]


class CompanyDetails(BaseModel):
    model_config = ConfigDict(extra="forbid")

    description: Annotated[str, _text(5000), AfterValidator(refuse_insults)] | None = None
    industry: Short | None = None
    company_size: CompanySize | None = None
    website: Annotated[str | None, AfterValidator(_web_address)] = None
    city: Short | None = None
    country: Short | None = None
    address: Annotated[str, _text(255)] | None = None


class CompanyCreate(CompanyDetails):
    name: Name


class CompanyUpdate(CompanyDetails):
    """Only the fields that are sent change; null clears a field."""

    name: Name = ""  # never applied: only sent fields are used


class VerificationRequest(BaseModel):
    """What an administrator needs to check that the company exists."""

    model_config = ConfigDict(extra="forbid")

    registration_number: Annotated[str, _text(100, min_length=3)]
    note: Annotated[str, _text(1000)] | None = None


class PublicCompany(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: str
    description: str | None = None
    logo_url: str | None = None
    industry: str | None = None
    company_size: str | None = None
    website: str | None = None
    city: str | None = None
    country: str | None = None
    is_verified: bool


class PublicCompanyListItem(PublicCompany):
    open_jobs: int


class CompanyListResponse(BaseModel):
    items: list[PublicCompanyListItem]
    total: int
    page: int
    limit: int
    pages: int
    has_next: bool
    has_previous: bool


class OwnCompany(PublicCompany):
    owner_id: uuid.UUID
    address: str | None = None
    is_active: bool
    verification_status: VerificationStatus
    registration_number: str | None = None
    verification_note: str | None = None
    verification_submitted_at: datetime | None = None
    verification_feedback: str | None = None
    profile_completeness: int | None = None
    created_at: datetime
    updated_at: datetime


# ── Team ────────────────────────────────────────────────────────────


class TeamPerson(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    first_name: str
    last_name: str
    email: str


class TeamInvitation(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    expires_at: datetime


class Team(BaseModel):
    owner: TeamPerson
    members: list[TeamPerson]
    invitations: list[TeamInvitation] = Field(description="Empty for anyone but the owner")


class InvitationCreate(BaseModel):
    email: EmailStr = Field(max_length=255)

    @field_validator("email")
    @classmethod
    def lower_case(cls, value: str) -> str:
        return value.lower()


class ReceivedInvitation(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    company: PublicCompany
    expires_at: datetime
