from typing import Any
from uuid import UUID

from fastapi import UploadFile
from sqlalchemy import exists, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundException
from app.core.storage import delete_quietly, get_storage
from app.models.company import Company
from app.models.job_seeker import JobSeekerProfile
from app.models.resume import Resume
from app.utils.files import read_image

# How much each part counts towards a complete profile. Each set sums to 100.
JOB_SEEKER_FIELDS: dict[str, int] = {
    "title": 15,
    "bio": 10,
    "skills": 15,
    "experience_years": 5,
    "education": 10,
    "work_experience": 10,
    "languages": 5,
    "city": 10,
    "profile_picture_url": 5,
    "resume": 15,
}

COMPANY_FIELDS: dict[str, int] = {
    "description": 25,
    "logo_url": 20,
    "industry": 20,
    "city": 15,
    "company_size": 10,
    "website": 10,
}


def calculate_completeness(
    present: dict[str, Any], weights: dict[str, int]
) -> tuple[int, list[str]]:
    missing = [
        field for field in weights if present.get(field) is None or present[field] in ("", [], False)
    ]
    # Zero years of experience is an answer, although `0 == False`.
    if present.get("experience_years") == 0 and "experience_years" in missing:
        missing.remove("experience_years")
    return 100 - sum(weights[field] for field in missing), missing


def company_completeness(company: Company) -> tuple[int, list[str]]:
    return calculate_completeness(
        {field: getattr(company, field) for field in COMPANY_FIELDS}, COMPANY_FIELDS
    )


class ProfileService:
    """The job seeker's own profile."""

    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def _find(self, user_id: UUID) -> JobSeekerProfile | None:
        result = await self.session.execute(
            select(JobSeekerProfile).where(JobSeekerProfile.user_id == user_id)
        )
        return result.scalar_one_or_none()

    async def _find_or_create(self, user_id: UUID) -> JobSeekerProfile:
        profile = await self._find(user_id)
        if profile is None:
            profile = JobSeekerProfile(user_id=user_id)
            self.session.add(profile)
            await self.session.flush()
        return profile

    async def get(self, user_id: UUID) -> JobSeekerProfile:
        profile = await self._find(user_id)
        if profile is None:
            raise NotFoundException(detail="Job seeker profile not found")
        return profile

    async def update(self, user_id: UUID, data: dict[str, Any]) -> JobSeekerProfile:
        profile = await self._find_or_create(user_id)
        for key, value in data.items():
            setattr(profile, key, value)
        return await self._save(profile)

    async def set_photo(self, user_id: UUID, file: UploadFile) -> str:
        contents = await read_image(file)
        profile = await self._find_or_create(user_id)
        previous = profile.profile_picture_url
        url = await get_storage().save_image("profiles", contents)
        profile.profile_picture_url = url
        await self._save(profile)
        await delete_quietly(images=[previous])
        return url

    async def remove_photo(self, user_id: UUID) -> None:
        profile = await self.get(user_id)
        previous = profile.profile_picture_url
        profile.profile_picture_url = None
        await self._save(profile)
        await delete_quietly(images=[previous])

    async def completeness(self, user_id: UUID) -> tuple[int, list[str]]:
        return await self._measure(await self._find(user_id) or JobSeekerProfile(user_id=user_id))

    async def refresh_completeness(self, user_id: UUID) -> None:
        """Called when something outside the profile row counts, such as a CV."""
        profile = await self._find_or_create(user_id)
        profile.profile_completeness, _ = await self._measure(profile)
        await self.session.flush()

    async def _measure(self, profile: JobSeekerProfile) -> tuple[int, list[str]]:
        present = {field: getattr(profile, field, None) for field in JOB_SEEKER_FIELDS}
        result = await self.session.execute(
            select(
                exists().where(Resume.user_id == profile.user_id, Resume.removed_at.is_(None))
            )
        )
        present["resume"] = bool(result.scalar())
        return calculate_completeness(present, JOB_SEEKER_FIELDS)

    async def _save(self, profile: JobSeekerProfile) -> JobSeekerProfile:
        profile.profile_completeness, _ = await self._measure(profile)
        await self.session.commit()
        await self.session.refresh(profile)
        return profile
