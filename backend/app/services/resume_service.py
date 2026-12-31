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
from app.utils.files import CV_CONTENT_TYPES, read_cv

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
        count = await self.repository.count_for_user(user.id)
        if count >= MAX_RESUMES:
            raise BadRequestException(
                detail=f"You can keep {MAX_RESUMES} CVs. Remove one before adding another"
            )
        document = await read_cv(file)
        key = f"cvs/{user.id}/{uuid.uuid4().hex}{document.extension}"
        await get_storage().save_private(key, document.contents)
        resume = Resume(
            user_id=user.id,
            file_name=document.file_name,
            content_type=document.content_type,
            size_bytes=len(document.contents),
            storage_key=key,
            is_default=await self.repository.get_default(user.id) is None,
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
        was_default, key = resume.is_default, resume.storage_key
        keep_file = await self.repository.is_used(resume.id)
        if keep_file:
            resume.is_default = False
            resume.removed_at = datetime.now(UTC)
        else:
            await self.session.delete(resume)
        await self.session.flush()
        if was_default:
            remaining = await self.repository.list_for_user(user.id)
            if remaining:
                remaining[0].is_default = True
        await self.session.flush()
        await ProfileService(self.session).refresh_completeness(user.id)
        await self.session.commit()
        if not keep_file:
            await delete_quietly(private=[key])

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
