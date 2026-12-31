import uuid
from decimal import Decimal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.dependencies import get_optional_current_user
from app.core.database import get_db
from app.core.pagination import compute_pagination
from app.dependencies.company import require_employer
from app.models.job import JobStatus
from app.models.user import User
from app.schemas.job import (
    JobActionResponse,
    JobCreate,
    JobDetailResponse,
    JobListResponse,
    JobResponse,
    JobSearchFilters,
    JobSearchItem,
    JobSearchResponse,
    JobUpdate,
)
from app.services.job_service import JobService
from app.services.notification_service import send_new_job_alerts_push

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
    q: str | None = Query(None, max_length=200, description="Full-text search query"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=MAX_PAGE_SIZE),
    employment_type: str | None = Query(
        None, pattern="^(full-time|part-time|contract|internship|remote)$"
    ),
    experience_level: str | None = Query(None, pattern="^(entry|mid|senior|lead)$"),
    salary_min: float | None = Query(None, ge=0, description="Minimum desired salary"),
    salary_max: float | None = Query(None, ge=0, description="Maximum desired salary"),
    location: str | None = Query(None, max_length=255),
    is_remote: bool | None = None,
    days_ago: int | None = Query(
        None, ge=1, le=365, description="Only jobs posted within the last N days"
    ),
    company_id: uuid.UUID | None = None,
    sort_by: str = Query(
        "relevance", pattern="^(relevance|posted_date|salary_max|salary_min)$"
    ),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
    session: AsyncSession = Depends(get_db),
) -> JobSearchResponse:
    """Public job search: PostgreSQL full-text search with filters,
    sorting and pagination. Only published jobs are returned."""
    try:
        filters = JobSearchFilters(
            q=q,
            employment_type=employment_type,  # type: ignore[arg-type]
            experience_level=experience_level,  # type: ignore[arg-type]
            salary_min=(
                Decimal(str(salary_min)) if salary_min is not None else None
            ),
            salary_max=(
                Decimal(str(salary_max)) if salary_max is not None else None
            ),
            location=location,
            is_remote=is_remote,
            days_ago=days_ago,
            company_id=company_id,
            sort_by=sort_by,  # type: ignore[arg-type]
            sort_order=sort_order,  # type: ignore[arg-type]
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    service = _get_job_service(session)
    rows, total = await service.search_jobs(
        page=page,
        limit=limit,
        **filters.model_dump(),
    )
    items = [
        JobSearchItem.model_validate(job).model_copy(
            update={"relevance_score": score}
        )
        for job, score in rows
    ]
    return JobSearchResponse(
        items=items,
        **compute_pagination(total=total, page=page, limit=limit),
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
    """Soft delete: the job is closed (kept for record keeping/applications)."""
    service = _get_job_service(session)
    job = await service.delete_job(user=current_user, job_id=job_id)
    return JobActionResponse(
        id=job.id,
        status=job.status.value if hasattr(job.status, "value") else str(job.status),
        detail="Job deleted (soft delete); status set to closed",
    )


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
    job = await service.publish_job(user=current_user, job_id=job_id)
    # Week 7: notify matching job seekers in the background
    background_tasks.add_task(
        send_new_job_alerts_push,
        job_id=job.id,
    )
    return JobResponse.model_validate(job)
