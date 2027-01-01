import asyncio
import uuid
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

import httpx
from fastapi import UploadFile
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import BadRequestException, ConflictException, NotFoundException
from app.core.storage import delete_quietly, get_storage
from app.models.resume import Resume
from app.models.user import User
from app.repositories.resume_repository import ResumeRepository
from app.services.profile_service import ProfileService
from app.utils.cv_pdf import CvContent, build_cv
from app.utils.files import CV_CONTENT_TYPES, Document, read_cv, safe_file_name

MAX_RESUMES = 5


@dataclass(frozen=True)
class SentResume:
    contents: bytes
    file_name: str
    content_type: str


async def read_legacy_resume(address: str | None) -> SentResume:
    """CVs sent before the `resumes` table existed: a path under UPLOAD_DIR, or
    a Cloudinary address. The API fetches them so that access is still checked."""
    missing = NotFoundException(detail="This file is no longer available")
    extension = Path(address or "").suffix.lower()
    if extension not in CV_CONTENT_TYPES:
        raise missing
    if address.startswith("https://res.cloudinary.com/"):
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(address)
        if response.is_error:
            raise missing
        contents = response.content
    else:
        folder = (Path(settings.UPLOAD_DIR) / "resumes").resolve()
        target = (folder / Path(*Path(address).parts[-2:])).resolve()
        if not target.is_relative_to(folder) or not target.is_file():
            raise missing
        contents = await asyncio.to_thread(target.read_bytes)
    return SentResume(contents, f"CV{extension}", CV_CONTENT_TYPES[extension])


class ResumeService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repository = ResumeRepository(session)

    async def list(self, user: User) -> Sequence[Resume]:
        return await self.repository.list_for_user(user.id)

    async def upload(self, user: User, file: UploadFile, *, commit: bool = True) -> Resume:
        """Store a CV. The first one becomes the default."""
        await self._check_room(user)
        document = await read_cv(file)
        return await self._store(user, document, commit=commit)

    async def make_from_profile(self, user: User) -> Resume:
        """Write a CV from the profile. It takes the place of the one made before."""
        profile = await ProfileService(self.session).find(user.id)
        if profile is None or not (
            profile.work_experience or profile.education or profile.skills
        ):
            raise BadRequestException(
                detail="Add your work experience, education or skills to your profile first"
            )
        previous = await self.repository.get_made_from_profile(user.id)
        if previous is None:
            await self._check_room(user)
        name = f"{user.first_name} {user.last_name}"
        content = CvContent(
            name=name,
            contact=[user.phone or "", user.email, profile.city or ""],
            title=profile.title or "",
            bio=profile.bio or "",
            skills=profile.skills or [],
            work_experience=profile.work_experience or [],
            education=profile.education or [],
            languages=profile.languages or [],
        )
        # Drawing takes the processor, which other requests need meanwhile.
        contents = await asyncio.to_thread(build_cv, content)
        document = Document(safe_file_name(f"CV {name}", ".pdf"), ".pdf", contents)
        was_default = previous is not None and previous.is_default
        old_file = await self._take_away(previous) if previous else None
        resume = await self._store(
            user, document, made_from_profile=True, is_default=was_default
        )
        await delete_quietly(private=[old_file])
        return resume

    async def _check_room(self, user: User) -> None:
        if await self.repository.count_for_user(user.id) >= MAX_RESUMES:
            raise BadRequestException(
                detail=f"You can keep {MAX_RESUMES} CVs. Remove one before adding another"
            )

    async def _store(
        self,
        user: User,
        document: Document,
        *,
        made_from_profile: bool = False,
        is_default: bool = False,
        commit: bool = True,
    ) -> Resume:
        key = f"cvs/{user.id}/{uuid.uuid4().hex}{document.extension}"
        await get_storage().save_private(key, document.contents)
        resume = Resume(
            user_id=user.id,
            file_name=document.file_name,
            content_type=document.content_type,
            size_bytes=len(document.contents),
            storage_key=key,
            is_default=is_default or await self.repository.get_default(user.id) is None,
            made_from_profile=made_from_profile,
        )
        try:
            self.session.add(resume)
            await self.session.flush()
            await ProfileService(self.session).refresh_completeness(user.id)
            if commit:
                await self.session.commit()
        except IntegrityError as exc:
            await self.session.rollback()
            await delete_quietly(private=[key])
            raise ConflictException(detail="Another upload is in progress. Try again") from exc
        return resume

    async def set_default(self, user: User, resume_id: uuid.UUID) -> Resume:
        resume = await self._get_own(user, resume_id)
        await self.repository.clear_default(user.id)
        resume.is_default = True
        await self.session.commit()
        return resume

    async def remove(self, user: User, resume_id: uuid.UUID) -> None:
        resume = await self._get_own(user, resume_id)
        was_default = resume.is_default
        old_file = await self._take_away(resume)
        if was_default:
            remaining = await self.repository.list_for_user(user.id)
            if remaining:
                remaining[0].is_default = True
        await self.session.flush()
        await ProfileService(self.session).refresh_completeness(user.id)
        await self.session.commit()
        await delete_quietly(private=[old_file])

    async def _take_away(self, resume: Resume) -> str | None:
        """Returns the file to delete after the commit. None when an employer
        received it: then the CV is only hidden from its owner."""
        old_file = None
        if await self.repository.is_used(resume.id):
            resume.is_default = False
            resume.removed_at = datetime.now(UTC)
        else:
            old_file = resume.storage_key
            await self.session.delete(resume)
        await self.session.flush()
        return old_file

    async def read(self, resume: Resume) -> bytes:
        contents = await get_storage().read_private(resume.storage_key)
        if contents is None:
            raise NotFoundException(detail="This file is no longer available")
        return contents

    async def get_own(self, user: User, resume_id: uuid.UUID) -> Resume:
        return await self._get_own(user, resume_id)

    async def _get_own(self, user: User, resume_id: uuid.UUID) -> Resume:
        resume = await self.repository.get_for_user(resume_id, user.id)
        if resume is None:
            raise NotFoundException(detail="CV not found")
        return resume
