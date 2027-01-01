"""The job seeker's own profile, photo and CVs."""

import uuid

from fastapi import APIRouter, Depends, File, Response, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.dependencies import require_job_seeker
from app.api.v1.responses import download
from app.core.database import get_db
from app.core.rate_limit import rate_limit
from app.models.user import User
from app.schemas.profile import (
    ImageUploadResponse,
    JobSeekerProfileResponse,
    JobSeekerProfileUpdate,
    ProfileCompletenessResponse,
    ResumeResponse,
)
from app.services.profile_service import ProfileService
from app.services.resume_service import ResumeService

router = APIRouter(prefix="/profiles/me", tags=["profiles"])


def get_profiles(session: AsyncSession = Depends(get_db)) -> ProfileService:
    return ProfileService(session)


def get_resumes(session: AsyncSession = Depends(get_db)) -> ResumeService:
    return ResumeService(session)


@router.get("/job-seeker", response_model=JobSeekerProfileResponse)
async def get_my_profile(
    user: User = Depends(require_job_seeker), profiles: ProfileService = Depends(get_profiles)
):
    return await profiles.get(user.id)


@router.put("/job-seeker", response_model=JobSeekerProfileResponse)
async def update_my_profile(
    body: JobSeekerProfileUpdate,
    user: User = Depends(require_job_seeker),
    profiles: ProfileService = Depends(get_profiles),
):
    values = body.model_dump()
    return await profiles.update(user.id, {key: values[key] for key in body.model_fields_set})


@router.get("/job-seeker/completeness", response_model=ProfileCompletenessResponse)
async def get_my_completeness(
    user: User = Depends(require_job_seeker), profiles: ProfileService = Depends(get_profiles)
):
    score, missing = await profiles.completeness(user.id)
    return ProfileCompletenessResponse(completeness=score, missing_fields=missing)


@router.post("/job-seeker/photo", response_model=ImageUploadResponse, status_code=201, dependencies=[rate_limit("upload")])
async def upload_photo(
    file: UploadFile = File(...),
    user: User = Depends(require_job_seeker),
    profiles: ProfileService = Depends(get_profiles),
):
    """JPEG, PNG or WebP up to 5 MB. Scaled to fit 512 x 512, metadata removed."""
    return ImageUploadResponse(url=await profiles.set_photo(user.id, file))


@router.delete("/job-seeker/photo", status_code=204)
async def remove_photo(
    user: User = Depends(require_job_seeker), profiles: ProfileService = Depends(get_profiles)
) -> None:
    await profiles.remove_photo(user.id)


# ── CVs ─────────────────────────────────────────────────────────────


@router.get("/resumes", response_model=list[ResumeResponse])
async def list_resumes(
    user: User = Depends(require_job_seeker), resumes: ResumeService = Depends(get_resumes)
):
    return await resumes.list(user)


@router.post("/resumes", response_model=ResumeResponse, status_code=201, dependencies=[rate_limit("upload")])
async def upload_resume(
    file: UploadFile = File(...),
    user: User = Depends(require_job_seeker),
    resumes: ResumeService = Depends(get_resumes),
):
    """PDF or Word, up to 5 MB. The first CV becomes the default."""
    return await resumes.upload(user, file)


@router.post("/resumes/from-profile", response_model=ResumeResponse, status_code=201, dependencies=[rate_limit("upload")])
async def make_resume_from_profile(
    user: User = Depends(require_job_seeker),
    resumes: ResumeService = Depends(get_resumes),
):
    """A PDF with what the profile says. It replaces the one that was made before."""
    return await resumes.make_from_profile(user)


@router.get("/resumes/{resume_id}/file")
async def download_resume(
    resume_id: uuid.UUID,
    user: User = Depends(require_job_seeker),
    resumes: ResumeService = Depends(get_resumes),
) -> Response:
    resume = await resumes.get_own(user, resume_id)
    return download(
        await resumes.read(resume), file_name=resume.file_name, content_type=resume.content_type
    )


@router.post("/resumes/{resume_id}/default", response_model=ResumeResponse)
async def set_default_resume(
    resume_id: uuid.UUID,
    user: User = Depends(require_job_seeker),
    resumes: ResumeService = Depends(get_resumes),
):
    return await resumes.set_default(user, resume_id)


@router.delete("/resumes/{resume_id}", status_code=204)
async def remove_resume(
    resume_id: uuid.UUID,
    user: User = Depends(require_job_seeker),
    resumes: ResumeService = Depends(get_resumes),
) -> None:
    """Employers who already received this CV keep access to it."""
    await resumes.remove(user, resume_id)
