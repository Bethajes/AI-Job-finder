"""Open jobs ranked by how well they fit a job seeker's profile. Fixed rules, no AI."""

from typing import Any, NamedTuple

from sqlalchemy import ColumnElement, Text, case, func, literal, null, select
from sqlalchemy.dialects.postgresql import array
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import contains_eager

from app.data.reference import REGIONS
from app.models.application import Application
from app.models.job import ExperienceLevel, Job
from app.models.job_seeker import JobSeekerProfile
from app.repositories.job_repository import contains, publicly_listed

# The most points for each reason. Together they make 100.
SKILL_POINTS = 10  # for each skill, for up to four of them
MAX_SKILL_POINTS = 40
PROFESSION_POINTS = 25
PLACE_POINTS = 20
SAME_REGION_POINTS = 10
EXPERIENCE_POINTS = 15
NEAR_EXPERIENCE_POINTS = 5

# The years of experience from which a level fits.
LEVELS = [
    (0, ExperienceLevel.entry),
    (2, ExperienceLevel.mid),
    (5, ExperienceLevel.senior),
    (10, ExperienceLevel.lead),
]


class Recommendation(NamedTuple):
    job: Job
    score: int
    skills: list[str]
    profession: bool
    place: str | None
    experience: bool


def region_of(city: str) -> str | None:
    wanted = city.strip().lower()
    return next(
        (region for region, cities in REGIONS.items() if wanted in map(str.lower, cities)), None
    )


def _place(city: str | None) -> ColumnElement[str | None]:
    """`city`, `region` or `remote`. Nothing when we don't know where the person is."""
    if not city:
        return null()
    choices: list[Any] = [
        (contains(Job.location, city), "city"),
        (Job.is_remote.is_(True), "remote"),
    ]
    if region := region_of(city):
        choices.append((func.lower(Job.region) == region.lower(), "region"))
    return case(*choices, else_=None)


def _experience(years: int | None) -> tuple[ColumnElement[bool], ColumnElement[int]]:
    """Whether the level is the person's own, and the points for it."""
    if years is None:
        return literal(False), literal(0)
    position = max(i for i, (from_years, _) in enumerate(LEVELS) if years >= from_years)
    near = [
        LEVELS[i][1].value for i in (position - 1, position + 1) if 0 <= i < len(LEVELS)
    ]
    fits = Job.experience_level == LEVELS[position][1].value
    return fits, case(
        (fits, EXPERIENCE_POINTS),
        (Job.experience_level.in_(near), NEAR_EXPERIENCE_POINTS),
        else_=0,
    )


class RecommendationRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def find(
        self, profile: JobSeekerProfile, *, offset: int, limit: int
    ) -> tuple[list[Recommendation], int]:
        """Best first. A job must ask for a skill or the profession of the
        person: the right city alone does not make a job fit."""
        skills = profile.skills or []
        wishes = [func.plainto_tsquery("english", text) for text in (*skills, profile.title) if text]
        if not wishes:
            return [], 0
        anything = wishes[0]
        for wish in wishes[1:]:
            anything = anything.op("||")(wish)

        found = func.array_remove(
            array(
                [
                    case((self._mentions(skill), literal(skill)), else_=None)
                    for skill in skills
                ],
                type_=Text,
            ),
            None,
        )
        profession = self._mentions(profile.title) if profile.title else literal(False)
        place = _place(profile.city)
        fits_experience, experience_points = _experience(profile.experience_years)
        score = (
            func.least(func.cardinality(found) * SKILL_POINTS, MAX_SKILL_POINTS)
            + case((profession, PROFESSION_POINTS), else_=0)
            + case(
                (place.in_(["city", "remote"]), PLACE_POINTS),
                (place == "region", SAME_REGION_POINTS),
                else_=0,
            )
            + experience_points
        )
        conditions = [
            *publicly_listed(),
            Job.search_vector.op("@@")(anything),
            ~select(Application.id)
            .where(Application.job_id == Job.id, Application.applicant_id == profile.user_id)
            .exists(),
        ]
        total = await self.session.scalar(
            select(func.count(Job.id)).join(Job.company).where(*conditions)
        )
        rows = await self.session.execute(
            select(Job, score, found, profession, place, fits_experience)
            .join(Job.company)
            .options(contains_eager(Job.company))
            .where(*conditions)
            .order_by(score.desc(), Job.posted_date.desc().nullslast(), Job.id)
            .offset(offset)
            .limit(limit)
        )
        return [Recommendation(*row) for row in rows.all()], total or 0

    @staticmethod
    def _mentions(text: str) -> ColumnElement[bool]:
        return Job.search_vector.op("@@")(func.plainto_tsquery("english", text))
