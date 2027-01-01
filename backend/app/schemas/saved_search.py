import uuid
from datetime import datetime
from typing import Annotated, Any, Self

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator

from app.schemas.job import (
    EducationLevelLiteral,
    EmploymentTypeLiteral,
    ExperienceLevelLiteral,
    WorkArrangementLiteral,
)

Words = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
Salary = Annotated[int, Field(ge=0, le=999_999_999_999)]


class SavedSearchFilters(BaseModel):
    """The filters of GET /jobs/search that say which jobs a person wants. The
    order and the age of a job make no sense for jobs that are still to come."""

    model_config = ConfigDict(extra="forbid")

    q: Words | None = None
    company: Words | None = None
    location: Words | None = Field(None, description="City or region")
    industry: Words | None = None
    employment_type: list[EmploymentTypeLiteral] = []
    experience_level: list[ExperienceLevelLiteral] = []
    education_level: list[EducationLevelLiteral] = []
    work_arrangement: list[WorkArrangementLiteral] = []
    salary_min: Salary | None = Field(None, description="In birr")
    salary_max: Salary | None = Field(None, description="In birr")

    @field_validator("q", "company", "location", "industry")
    @classmethod
    def empty_is_not_set(cls, value: str | None) -> str | None:
        # PostgreSQL can't store the character with the number zero.
        return (value or "").replace("\x00", "") or None

    @field_validator("employment_type", "experience_level", "education_level", "work_arrangement")
    @classmethod
    def same_choice_same_search(cls, value: list[str]) -> list[str]:
        return sorted(set(value))

    @model_validator(mode="after")
    def check_the_whole(self) -> Self:
        if not self.stored():
            raise ValueError("Choose at least one word or filter")
        if self.salary_min and self.salary_max and self.salary_min > self.salary_max:
            raise ValueError("salary_min must be less than or equal to salary_max")
        return self

    def stored(self) -> dict[str, Any]:
        return self.model_dump(mode="json", exclude_defaults=True)


class SavedSearchResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    filters: dict[str, Any]
    created_at: datetime
