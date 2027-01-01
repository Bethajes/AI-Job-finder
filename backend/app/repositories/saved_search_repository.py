import uuid
from collections.abc import Sequence
from typing import Any

from sqlalchemy import ColumnElement, Numeric, Text, and_, cast, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.company import Company
from app.models.job import Job
from app.models.saved_search import SavedSearch
from app.models.user import User, UserRole
from app.repositories.job_repository import publicly_listed


def _wanted(name: str) -> Any:
    return SavedSearch.filters[name].astext


def _inside(column: Any, name: str) -> ColumnElement[bool]:
    return func.strpos(func.lower(column), func.lower(_wanted(name))) > 0


def _matches() -> ColumnElement[bool]:
    """The rules of `JobRepository._filters`, the other way round: from one job to
    the searches that find it. `test_saved_searches.py` compares the two."""
    salary = {name: cast(_wanted(name), Numeric) for name in ("salary_min", "salary_max")}
    rules: dict[str, ColumnElement[bool]] = {
        "q": or_(
            Job.search_vector.op("@@")(func.websearch_to_tsquery("english", _wanted("q"))),
            _inside(Job.title, "q"),
            _inside(Company.name, "q"),
        ),
        "company": _inside(Company.name, "company"),
        "location": or_(_inside(Job.location, "location"), _inside(Job.region, "location")),
        "industry": func.lower(Job.industry) == func.lower(_wanted("industry")),
        "salary_min": and_(
            func.coalesce(Job.salary_max, Job.salary_min) >= salary["salary_min"],
            Job.currency == "ETB",
        ),
        "salary_max": and_(
            func.coalesce(Job.salary_min, Job.salary_max) <= salary["salary_max"],
            Job.currency == "ETB",
        ),
    }
    for name, column in (
        ("employment_type", Job.employment_type),
        ("experience_level", Job.experience_level),
        ("education_level", Job.education_level),
        ("work_arrangement", Job.work_arrangement),
    ):
        rules[name] = SavedSearch.filters[name].op("?")(cast(column, Text))
    return and_(
        *(or_(~SavedSearch.filters.has_key(name), rule) for name, rule in rules.items())
    )


class SavedSearchRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_for_user(self, user_id: uuid.UUID) -> Sequence[SavedSearch]:
        result = await self.session.execute(
            select(SavedSearch)
            .where(SavedSearch.user_id == user_id)
            .order_by(SavedSearch.created_at.desc(), SavedSearch.id)
        )
        return result.scalars().all()

    async def get_for_user(self, search_id: uuid.UUID, user_id: uuid.UUID) -> SavedSearch | None:
        return await self.session.scalar(
            select(SavedSearch).where(SavedSearch.id == search_id, SavedSearch.user_id == user_id)
        )

    async def find_people_for(self, job_id: uuid.UUID) -> Sequence[User]:
        """Active job seekers with a search that finds this job."""
        found = (
            select(SavedSearch.user_id)
            .select_from(SavedSearch)
            .join(Job, Job.id == job_id)
            .join(Company, Company.id == Job.company_id)
            .where(*publicly_listed(), _matches())
        )
        result = await self.session.execute(
            select(User)
            .where(
                User.id.in_(found),
                User.role == UserRole.job_seeker,
                User.is_active.is_(True),
            )
            .order_by(User.id)
        )
        return result.scalars().all()
