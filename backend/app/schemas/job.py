import uuid
from datetime import UTC, datetime
from decimal import Decimal
from typing import Annotated, ClassVar, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_serializer,
    field_validator,
    model_validator,
)

from app.utils.insults import refuse_insults

EmploymentTypeLiteral = Literal[
    "full-time", "part-time", "contract", "internship", "remote"
]
ExperienceLevelLiteral = Literal["entry", "mid", "senior", "lead"]
WorkArrangementLiteral = Literal["on-site", "hybrid", "remote"]
EducationLevelLiteral = Literal[
    "none", "high-school", "tvet", "diploma", "bachelor", "master", "doctorate"
]
JobStatusLiteral = Literal["draft", "published", "closed", "expired"]


def _validate_deadline_is_future(value: datetime | None) -> datetime | None:
    if value is None:
        return value
    aware = value if value.tzinfo is not None else value.replace(tzinfo=UTC)
    if aware <= datetime.now(UTC):
        raise ValueError("application_deadline must be in the future")
    return value


def _clean_string_list(values: list[str]) -> list[str]:
    return [item.strip() for item in values if item and item.strip()]


Questions = Annotated[
    list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]],
    Field(max_length=5, description="What everyone who applies must answer"),
    AfterValidator(lambda questions: list(dict.fromkeys(questions))),
]


# ── Create ──────────────────────────────────────────────────────────


class JobCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=10, max_length=20_000)
    requirements: list[str] = Field(default_factory=list, max_length=50)
    responsibilities: list[str] = Field(default_factory=list, max_length=50)
    questions: Questions = []

    company_id: uuid.UUID
    employment_type: EmploymentTypeLiteral
    experience_level: ExperienceLevelLiteral = "entry"
    education_level: EducationLevelLiteral | None = None
    vacancies: int = Field(1, ge=1, le=10_000)

    # Before tax, per month.
    salary_min: Decimal | None = Field(None, ge=0, le=999_999_999_999)
    salary_max: Decimal | None = Field(None, ge=0, le=999_999_999_999)
    currency: str = Field("ETB", min_length=3, max_length=3)

    location: str | None = Field(None, max_length=255)
    region: str | None = Field(None, max_length=100)
    work_arrangement: WorkArrangementLiteral | None = None
    is_remote: bool = Field(False, deprecated="Use work_arrangement")

    application_deadline: datetime | None = None

    industry: str | None = Field(
        None, max_length=100, description="Defaults to the industry of the company"
    )
    category: str | None = Field(None, max_length=100)
    tags: list[str] = Field(default_factory=list, max_length=30)

    _refuse_insults = field_validator(
        "title", "description", "requirements", "responsibilities", "questions", "tags"
    )(refuse_insults)

    @field_validator("currency")
    @classmethod
    def uppercase_currency(cls, v: str) -> str:
        return v.strip().upper()

    @field_validator("requirements", "responsibilities", "tags")
    @classmethod
    def strip_items(cls, v: list[str]) -> list[str]:
        return _clean_string_list(v)

    @field_validator("application_deadline")
    @classmethod
    def deadline_must_be_future(cls, v: datetime | None) -> datetime | None:
        return _validate_deadline_is_future(v)

    @model_validator(mode="after")
    def validate_salary_range(self) -> "JobCreate":
        if (
            self.salary_min is not None
            and self.salary_max is not None
            and self.salary_min > self.salary_max
        ):
            raise ValueError("salary_min must be less than or equal to salary_max")
        return self


# ── Update (PATCH semantics: all optional) ──────────────────────────


class JobUpdate(BaseModel):
    _CLEARABLE: ClassVar[set[str]] = {
        "education_level", "salary_min", "salary_max", "location", "region",
        "application_deadline", "industry", "category",
    }

    title: str | None = Field(None, min_length=3, max_length=200)
    description: str | None = Field(None, min_length=10, max_length=20_000)
    requirements: list[str] | None = Field(None, max_length=50)
    responsibilities: list[str] | None = Field(None, max_length=50)
    questions: Questions | None = None

    employment_type: EmploymentTypeLiteral | None = None
    experience_level: ExperienceLevelLiteral | None = None
    education_level: EducationLevelLiteral | None = None
    vacancies: int | None = Field(None, ge=1, le=10_000)

    salary_min: Decimal | None = Field(None, ge=0, le=999_999_999_999)
    salary_max: Decimal | None = Field(None, ge=0, le=999_999_999_999)
    currency: str | None = Field(None, min_length=3, max_length=3)

    location: str | None = Field(None, max_length=255)
    region: str | None = Field(None, max_length=100)
    work_arrangement: WorkArrangementLiteral | None = None
    is_remote: bool | None = Field(None, deprecated="Use work_arrangement")

    application_deadline: datetime | None = None

    industry: str | None = Field(None, max_length=100)
    category: str | None = Field(None, max_length=100)
    tags: list[str] | None = Field(None, max_length=30)

    _refuse_insults = field_validator(
        "title", "description", "requirements", "responsibilities", "questions", "tags"
    )(refuse_insults)

    @field_validator("currency")
    @classmethod
    def uppercase_currency(cls, v: str | None) -> str | None:
        return v.strip().upper() if v else v

    @field_validator("requirements", "responsibilities", "tags")
    @classmethod
    def strip_items(cls, v: list[str] | None) -> list[str] | None:
        return _clean_string_list(v) if v is not None else None

    @field_validator("application_deadline")
    @classmethod
    def deadline_must_be_future(cls, v: datetime | None) -> datetime | None:
        return _validate_deadline_is_future(v)

    @model_validator(mode="after")
    def required_fields_cannot_be_cleared(self) -> "JobUpdate":
        for name in self.model_fields_set - self._CLEARABLE:
            if getattr(self, name) is None:
                raise ValueError(f"{name} cannot be empty")
        return self

    @model_validator(mode="after")
    def validate_salary_range(self) -> "JobUpdate":
        if (
            self.salary_min is not None
            and self.salary_max is not None
            and self.salary_min > self.salary_max
        ):
            raise ValueError("salary_min must be less than or equal to salary_max")
        return self


# ── Responses ───────────────────────────────────────────────────────


class CompanyBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: str
    logo_url: str | None = None
    city: str | None = None
    is_verified: bool


class JobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    description: str
    requirements: list[str]
    responsibilities: list[str]
    questions: list[str]

    employment_type: EmploymentTypeLiteral
    experience_level: ExperienceLevelLiteral
    salary_min: Decimal | None = None
    salary_max: Decimal | None = None
    currency: str

    education_level: EducationLevelLiteral | None = None
    vacancies: int = 1

    location: str | None = None
    region: str | None = None
    work_arrangement: WorkArrangementLiteral
    is_remote: bool

    company_id: uuid.UUID
    posted_by_id: uuid.UUID | None
    company: CompanyBrief

    status: JobStatusLiteral
    is_open: bool = Field(description="Accepts applications right now")
    application_deadline: datetime | None = None
    posted_date: datetime | None = None
    closing_date: datetime | None = None

    views_count: int
    applications_count: int

    is_featured: bool
    industry: str | None = None
    category: str | None = None
    tags: list[str]

    created_at: datetime
    updated_at: datetime

    @field_serializer("salary_min", "salary_max")
    def serialize_salary(self, value: Decimal | None) -> float | None:
        return float(value) if value is not None else None


class JobListResponse(BaseModel):
    items: list[JobResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class JobActionResponse(BaseModel):
    id: uuid.UUID
    status: JobStatusLiteral
    detail: str


# ── Week 5: Search / filtering / sorting ────────────────────────────

SortByLiteral = Literal["relevance", "posted_date", "salary_max", "salary_min"]
SortOrderLiteral = Literal["asc", "desc"]


class JobSearchFilters(BaseModel):
    """Query parameters of GET /jobs/search. Parameters that name a choice can be
    repeated: `employment_type=contract&employment_type=internship`."""

    q: str | None = Field(None, max_length=200, description="Words in the job or company name")
    title: str | None = Field(None, max_length=200)
    company: str | None = Field(None, max_length=255, description="Part of the company name")
    company_id: uuid.UUID | None = None
    employment_type: list[EmploymentTypeLiteral] = []
    experience_level: list[ExperienceLevelLiteral] = []
    education_level: list[EducationLevelLiteral] = []
    work_arrangement: list[WorkArrangementLiteral] = []
    industry: str | None = Field(None, max_length=100)
    category: str | None = Field(None, max_length=100)
    location: str | None = Field(None, max_length=255, description="City or region")
    salary_min: Decimal | None = Field(None, ge=0, le=999_999_999_999)
    salary_max: Decimal | None = Field(None, ge=0, le=999_999_999_999)
    currency: Annotated[str, Field(pattern="^[A-Z]{3}$")] = "ETB"
    is_remote: bool | None = None
    is_featured: bool | None = None
    days_ago: int | None = Field(None, ge=1, le=365, description="Published in the last N days")
    sort_by: SortByLiteral = "relevance"
    sort_order: SortOrderLiteral = "desc"
    page: int = Field(1, ge=1, le=10_000)
    limit: int = Field(20, ge=1, le=100)

    @field_validator("q", "title", "company", "industry", "category", "location")
    @classmethod
    def strip_query(cls, v: str | None) -> str | None:
        if v is None:
            return None
        stripped = v.strip()
        return stripped or None

    @model_validator(mode="after")
    def validate_salary_range(self) -> "JobSearchFilters":
        if (
            self.salary_min is not None
            and self.salary_max is not None
            and self.salary_min > self.salary_max
        ):
            raise ValueError("salary_min must be less than or equal to salary_max")
        return self


class OwnJobFilters(BaseModel):
    """Query parameters of GET /jobs/mine."""

    company_id: uuid.UUID | None = None
    status: JobStatusLiteral | None = None
    q: str | None = Field(None, max_length=200)
    page: int = Field(1, ge=1, le=10_000)
    limit: int = Field(20, ge=1, le=100)


class OwnJob(JobResponse):
    """The employer sees when a moderator has taken a job down."""

    is_hidden: bool


class OwnJobListResponse(BaseModel):
    items: list[OwnJob]
    total: int
    page: int
    limit: int
    pages: int
    has_next: bool
    has_previous: bool


class JobSearchItem(BaseModel):
    """Slim job card used in search results."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    employment_type: EmploymentTypeLiteral
    experience_level: ExperienceLevelLiteral
    salary_min: Decimal | None = None
    salary_max: Decimal | None = None
    currency: str
    location: str | None = None
    region: str | None = None
    work_arrangement: WorkArrangementLiteral
    is_remote: bool
    is_featured: bool = False
    industry: str | None = None
    company_id: uuid.UUID
    company: CompanyBrief
    posted_date: datetime | None = None
    application_deadline: datetime | None = None
    category: str | None = None
    tags: list[str]
    views_count: int
    relevance_score: float | None = None

    @field_serializer("salary_min", "salary_max", "relevance_score")
    def serialize_floats(self, value: Decimal | None) -> float | None:
        return float(value) if value is not None else None


class JobSearchResponse(BaseModel):
    items: list[JobSearchItem]
    is_similar: bool = False
    total: int
    page: int
    limit: int
    pages: int
    has_next: bool
    has_previous: bool


class JobMatch(BaseModel):
    """Why a job is recommended."""

    model_config = ConfigDict(from_attributes=True)

    skills: list[str] = Field(description="Skills of the person that the job mentions")
    profession: bool = Field(description="The job mentions the profession of the person")
    place: Literal["city", "region", "remote"] | None
    experience: bool = Field(description="The level fits the years of experience")


class RecommendedJob(JobSearchItem):
    """`relevance_score` goes from 0 to 100."""

    match: JobMatch


class RecommendedJobsResponse(BaseModel):
    items: list[RecommendedJob]
    needs_profile: bool = Field(description="The profile has no profession and no skills yet")
    total: int
    page: int
    limit: int
    pages: int
    has_next: bool
    has_previous: bool


# ── Week 5: Enhanced job detail ─────────────────────────────────────


class JobDetailResponse(JobResponse):
    """Full job view with company info and related openings."""

    related_jobs: list["JobSearchItem"] = Field(default_factory=list)


JobSearchItem.model_rebuild()
JobDetailResponse.model_rebuild()