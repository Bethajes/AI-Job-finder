import uuid
from datetime import date, datetime
from typing import Annotated, Any, Literal, Self

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)


def _text(max_length: int, min_length: int = 0) -> Any:
    return StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length)


Required = Annotated[str, _text(150, min_length=1)]
Short = Annotated[str, _text(100)]
Month = Annotated[str, StringConstraints(pattern=r"^(19|20)\d\d-(0[1-9]|1[0-2])$")]
Skill = Annotated[str, _text(60, min_length=1)]


class ProfileCompletenessResponse(BaseModel):
    completeness: int = Field(ge=0, le=100, description="Percentage")
    missing_fields: list[str]


# ── Job seekers ─────────────────────────────────────────────────────


class Education(BaseModel):
    institution: Required
    degree: Required
    field_of_study: Short | None = None
    start_year: int | None = Field(None, ge=1950, le=2100)
    end_year: int | None = Field(None, ge=1950, le=2100, description="Or expected year")

    @model_validator(mode="after")
    def years_in_order(self) -> Self:
        if self.start_year and self.end_year and self.start_year > self.end_year:
            raise ValueError("The end year is before the start year")
        return self


class WorkExperience(BaseModel):
    job_title: Required
    company: Required
    location: Short | None = None
    start_date: Month
    end_date: Month | None = Field(None, description="Empty for the current job")
    description: Annotated[str, _text(2000)] | None = None

    @model_validator(mode="after")
    def dates_in_order(self) -> Self:
        if self.end_date and self.start_date > self.end_date:
            raise ValueError("The end date is before the start date")
        if self.start_date > date.today().strftime("%Y-%m"):
            raise ValueError("The start date is in the future")
        return self


class LanguageSkill(BaseModel):
    name: Annotated[str, _text(50, min_length=1)]
    proficiency: Literal["basic", "conversational", "fluent", "native"]


class JobSeekerProfileUpdate(BaseModel):
    """Only the fields that are sent change; null clears a field.

    Photo and CVs have their own upload endpoints. Addresses of files are never
    accepted from a client.
    """

    model_config = ConfigDict(extra="forbid")

    title: Annotated[str, _text(200)] | None = None
    bio: Annotated[str, _text(2000)] | None = None
    skills: list[Skill] | None = Field(None, max_length=50)
    languages: list[LanguageSkill] | None = Field(None, max_length=15)
    experience_years: int | None = Field(None, ge=0, le=60)
    education: list[Education] | None = Field(None, max_length=15)
    work_experience: list[WorkExperience] | None = Field(None, max_length=30)
    city: Short | None = None
    country: Short | None = None
    address: Annotated[str, _text(255)] | None = None

    @field_validator("skills")
    @classmethod
    def unique_skills(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        return list({skill.casefold(): skill for skill in reversed(value)}.values())[::-1]


class JobSeekerProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    title: str | None = None
    bio: str | None = None
    skills: list[str] | None = None
    languages: list[dict[str, Any]] | None = None
    experience_years: int | None = None
    # Rows saved before the entries had a fixed shape are returned as they are.
    education: list[dict[str, Any]] | None = None
    work_experience: list[dict[str, Any]] | None = None
    city: str | None = None
    country: str | None = None
    address: str | None = None
    profile_picture_url: str | None = None
    profile_completeness: int | None = None
    created_at: datetime
    updated_at: datetime


class ResumeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    file_name: str
    content_type: str
    size_bytes: int
    is_default: bool
    made_from_profile: bool
    created_at: datetime


class ImageUploadResponse(BaseModel):
    url: str
