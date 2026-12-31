import asyncio
import io
import json
import zipfile
from datetime import UTC, datetime
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundException
from app.models.user import User
from app.repositories.personal_data_repository import PersonalDataRepository
from app.services.resume_service import ResumeService
from app.utils.translations import t


def _readable(value: Any) -> str:
    return value.isoformat() if isinstance(value, datetime) else str(value)


def _pack(data: dict[str, Any], files: list[tuple[str, bytes]]) -> bytes:
    target = io.BytesIO()
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as archive:
        text = json.dumps(data, ensure_ascii=False, indent=2, default=_readable)
        archive.writestr("my-data.json", text)
        for name, contents in files:
            # CVs are compressed already.
            archive.writestr(name, contents, compress_type=zipfile.ZIP_STORED)
    return target.getvalue()


async def pack_personal_data(session: AsyncSession, user: User) -> bytes:
    """What JobFinder keeps about a person, with their CVs, as a ZIP file."""
    collected = await PersonalDataRepository(session).collect(user.id)
    resumes = ResumeService(session)
    files: list[tuple[str, bytes]] = []
    names: dict[Any, str] = {}
    # At most five. Removed CVs that an employer still has are in the list, and can
    # be opened in the application.
    for number, resume in enumerate(await resumes.list(user), start=1):
        try:
            contents = await resumes.read(resume)
        except NotFoundException:
            continue
        names[resume.id] = f"cvs/{number} {resume.file_name}"
        files.append((names[resume.id], contents))
    data = {
        "about": t(
            user.language,
            "This is what JobFinder keeps about you. Your password is not in it, because only "
            "a scrambled form of it is kept. Private notes of employers and administrators are "
            "not in it either.",
        ),
        "created_at": datetime.now(UTC),
        **collected,
        "account": collected["account"][0],
        "profile": next(iter(collected["profile"]), None),
        "cvs": [{**cv, "file": names.get(cv["id"])} for cv in collected["cvs"]],
    }
    return await asyncio.to_thread(_pack, data, files)
