import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.dependencies import (
    get_current_user,
    get_optional_current_user,
    require_job_seeker,
)
from app.core.database import get_db
from app.core.pagination import compute_pagination
from app.core.rate_limit import rate_limit
from app.dependencies.company import require_employer
from app.models.job import JobStatus
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.job import (
    JobActionResponse,
    JobCreate,
    JobDetailResponse,
    JobListResponse,
    JobMatch,
    JobResponse,
    JobSearchFilters,
    JobSearchItem,
    JobSearchResponse,
    JobUpdate,
    OwnJob,
    OwnJobFilters,
    OwnJobListResponse,
    RecommendedJob,
    RecommendedJobsResponse,
)
from app.schemas.report import JobReportCreate
from app.services.job_service import JobService
from app.services.notification_service import announce_new_job
from app.services.report_service import ReportService

router = APIRouter(prefix="/jobs", tags=["jobs"])

MAX_PAGE_SIZE = 100


def _get_job_service(session: AsyncSession) -> JobService:
    return JobService(session)


def _to_list_response(
    jobs, total: int, page: int, page_size: int
) -> JobListResponse:
    total_pages = max(1, -(-total // page_size))
    return JobListResponse(
        items=[JobResponse.model_validate(job) for job in jobs],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


# ── Public listing (keep above /{job_id} routes) ────────────────────


@router.get("", response_model=JobListResponse)
async def list_jobs(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=MAX_PAGE_SIZE),
    company_id: uuid.UUID | None = None,
    status: JobStatus | None = None,
    employment_type: str | None = Query(None, pattern="^(full-time|part-time|contract|internship|remote)$"),
    experience_level: str | None = Query(None, pattern="^(entry|mid|senior|lead)$"),
    location: str | None = None,
    category: str | None = None,
    is_remote: bool | None = None,
    search: str | None = Query(None, max_length=200),
    viewer: User | None = Depends(get_optional_current_user),
    session: AsyncSession = Depends(get_db),
) -> JobListResponse:
    """Public job board listing with filters. Owners may filter private statuses."""
    service = _get_job_service(session)
    jobs, total = await service.list_public_jobs(
        viewer=viewer,
        page=page,
        page_size=page_size,
        company_id=company_id,
        status=status,
        employment_type=employment_type,
        experience_level=experience_level,
        location=location,
        category=category,
        is_remote=is_remote,
        search=search,
    )
    return _to_list_response(jobs, total, page, page_size)


# ── Week 5: Public search (keep above /{job_id} routes) ─────────────


@router.get("/search", response_model=JobSearchResponse)
async def search_jobs(
    filters: Annotated[JobSearchFilters, Query()], session: AsyncSession = Depends(get_db)
) -> JobSearchResponse:
    """Search the jobs that are open now. Without `q`, relevance means newest first.

    When no job contains the words, jobs with similar words are returned, and
    `is_similar` is true.
    """
    rows, total, is_similar = await _get_job_service(session).search_jobs(filters)
    return JobSearchResponse(
        items=[
            JobSearchItem.model_validate(job).model_copy(update={"relevance_score": score})
            for job, score in rows
        ],
        is_similar=is_similar,
        **compute_pagination(total=total, page=filters.page, limit=filters.limit),
    )


@router.get("/recommended", response_model=RecommendedJobsResponse)
async def list_recommended_jobs(
    page: int = Query(1, ge=1, le=10_000),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(require_job_seeker),
    session: AsyncSession = Depends(get_db),
) -> RecommendedJobsResponse:
    """Open jobs that fit the profile of the job seeker, best first, with the
    reasons. Jobs that the person has applied to are left out."""
    found, total, needs_profile = await _get_job_service(session).recommend_jobs(
        user=current_user, page=page, limit=limit
    )
    return RecommendedJobsResponse(
        items=[
            RecommendedJob(
                **JobSearchItem.model_validate(row.job).model_dump(exclude={"relevance_score"}),
                relevance_score=row.score,
                match=JobMatch.model_validate(row),
            )
            for row in found
        ],
        needs_profile=needs_profile,
        **compute_pagination(total=total, page=page, limit=limit),
    )


@router.get("/mine", response_model=OwnJobListResponse)
async def list_own_jobs(
    filters: Annotated[OwnJobFilters, Query()],
    current_user: User = Depends(require_employer),
    session: AsyncSession = Depends(get_db),
) -> OwnJobListResponse:
    """The employer's jobs in every status, newest first."""
    jobs, total = await _get_job_service(session).list_own_jobs(user=current_user, filters=filters)
    return OwnJobListResponse(
        items=[OwnJob.model_validate(job) for job in jobs],
        **compute_pagination(total=total, page=filters.page, limit=filters.limit),
    )


# ── Employer actions ────────────────────────────────────────────────


@router.post("", response_model=JobResponse, status_code=201)
async def create_job(
    body: JobCreate,
    current_user: User = Depends(require_employer),
    session: AsyncSession = Depends(get_db),
) -> JobResponse:
    service = _get_job_service(session)
    job = await service.create_job(user=current_user, data=body.model_dump())
    return JobResponse.model_validate(job)


# ── Item routes ─────────────────────────────────────────────────────


@router.get("/{job_id}", response_model=JobDetailResponse)
async def get_job_details(
    job_id: uuid.UUID,
    include_related: bool = Query(
        True, alias="include_related", description="Include related job openings"
    ),
    viewer: User | None = Depends(get_optional_current_user),
    session: AsyncSession = Depends(get_db),
) -> JobDetailResponse:
    """Public job details; drafts and closed jobs are visible to their owner only.

    Includes company information and (optionally) related published openings
    from the same company or with a similar title."""
    service = _get_job_service(session)
    job, related = await service.get_job_detail(
        job_id,
        viewer=viewer,
        include_related=include_related,
    )
    detail = JobDetailResponse.model_validate(job)
    detail.related_jobs = [
        JobSearchItem.model_validate(related_job) for related_job in related
    ]
    return detail


@router.post(
    "/{job_id}/report",
    response_model=MessageResponse,
    status_code=201,
    dependencies=[rate_limit("report")],
)
async def report_job(
    job_id: uuid.UUID,
    body: JobReportCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> MessageResponse:
    """Tell the administrators about a problem. One report per person and job."""
    await ReportService(session).report_job(
        user=current_user, job_id=job_id, reason=body.reason, details=body.details
    )
    return MessageResponse(message="Thank you. Our team will look at this job")


@router.put("/{job_id}", response_model=JobResponse)
async def update_job(
    job_id: uuid.UUID,
    body: JobUpdate,
    current_user: User = Depends(require_employer),
    session: AsyncSession = Depends(get_db),
) -> JobResponse:
    service = _get_job_service(session)
    data = body.model_dump(exclude_unset=True)
    job = await service.update_job(user=current_user, job_id=job_id, data=data)
    return JobResponse.model_validate(job)


@router.delete("/{job_id}", response_model=JobActionResponse)
async def delete_job(
    job_id: uuid.UUID,
    current_user: User = Depends(require_employer),
    session: AsyncSession = Depends(get_db),
) -> JobActionResponse:
    """Removes a draft. A job that was public is closed and kept for its applicants."""
    job = await _get_job_service(session).delete_job(user=current_user, job_id=job_id)
    if job is None:
        return JobActionResponse(id=job_id, status="draft", detail="Draft deleted")
    return JobActionResponse(id=job.id, status="closed", detail="Job closed")


@router.patch("/{job_id}/close", response_model=JobResponse)
async def close_job(
    job_id: uuid.UUID,
    current_user: User = Depends(require_employer),
    session: AsyncSession = Depends(get_db),
) -> JobResponse:
    service = _get_job_service(session)
    job = await service.close_job(user=current_user, job_id=job_id)
    return JobResponse.model_validate(job)


@router.patch("/{job_id}/publish", response_model=JobResponse)
async def publish_job(
    job_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_employer),
    session: AsyncSession = Depends(get_db),
) -> JobResponse:
    service = _get_job_service(session)
    job, first_time = await service.publish_job(user=current_user, job_id=job_id)
    if first_time:
        background_tasks.add_task(announce_new_job, job.id)
    return JobResponse.model_validate(job)
