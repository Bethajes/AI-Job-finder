"""Week 6: Job application endpoints (submission, listing, management)."""

import uuid
from datetime import datetime
from typing import Any

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    Form,
    Query,
    Request,
    Response,
    UploadFile,
)
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from pydantic import TypeAdapter, ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.dependencies import get_current_user
from app.api.v1.responses import download
from app.core.client_ip import get_client_ip
from app.core.database import get_db
from app.core.enums import TERMINAL_STATUSES, ApplicationSource, ApplicationStatus
from app.core.pagination import compute_pagination
from app.core.rate_limit import enforce_rate_limit, rate_limit
from app.dependencies.company import require_employer
from app.models.user import User
from app.schemas.application import (
    Answer,
    ApplicantSummaryResponse,
    ApplicationActionResponse,
    ApplicationCreate,
    ApplicationEmployerDetail,
    ApplicationEmployerView,
    ApplicationNotesUpdate,
    ApplicationSeekerDetail,
    ApplicationSeekerView,
    ApplicationsMove,
    ApplicationsMoved,
    ApplicationStatusUpdate,
    ApplicationSubmitted,
    ApplicationWithdraw,
    CompanyApplicationsListResponse,
    InterviewConfirm,
    InterviewUpdate,
    MyApplicationsListResponse,
    RecruitmentStatistics,
)
from app.services.application_service import ApplicationService
from app.services.notification_service import (
    announce_application,
    announce_application_status,
    announce_interview,
    announce_interview_confirmed,
    announce_withdrawal,
)
from app.utils.applicants_xlsx import draw_applicants

router = APIRouter(prefix="/applications", tags=["applications"])

MAX_PAGE_SIZE = 100
MAX_EXPORT_SIZE = 5000


def _get_application_service(session: AsyncSession) -> ApplicationService:
    return ApplicationService(session)


_ANSWERS = TypeAdapter(list[Answer])


def _read_answers(answers: str | None) -> dict[str, str]:
    """FastAPI has no lists of objects in form data, so they come as one JSON text."""
    try:
        items = _ANSWERS.validate_json(answers) if answers else []
    except ValidationError as error:
        problems = error.errors(include_url=False, include_context=False, include_input=False)
        raise RequestValidationError(
            [{**problem, "loc": ("body", "answers", *problem["loc"])} for problem in problems]
        ) from error
    return {item.question: item.answer for item in items}


# ── Submission ──────────────────────────────────────────────────────


@router.post("", status_code=201, response_model=ApplicationSubmitted, dependencies=[rate_limit("upload")])
async def apply_to_job(
    background_tasks: BackgroundTasks,
    request: Request,
    job_id: uuid.UUID = Form(...),
    cover_letter: str | None = Form(None, max_length=5000),
    answers: str | None = Form(
        None,
        max_length=20_000,
        description="JSON: a list of `question` and `answer`, one for each of the job",
    ),
    source: ApplicationSource = Form(ApplicationSource.WEB),
    resume: UploadFile | None = File(None),
    resume_id: uuid.UUID | None = Form(None),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> ApplicationSubmitted:
    """Submit a job application (multipart/form-data).

    Send a new CV as `resume` (PDF or Word, 5 MB), or the `resume_id` of a saved
    one. With neither, the default CV is used. Sends confirmation emails to the
    applicant and a notification to the employer as background tasks.
    """
    body = ApplicationCreate(
        job_id=job_id,
        cover_letter=cover_letter,
        # Form() yields an ApplicationSource member; the Literal-typed schema
        # field needs its plain string value (pydantic Literal + str-enum).
        source=source.value if isinstance(source, ApplicationSource) else source,
    )
    service = _get_application_service(session)
    application = await service.submit_application(
        user=current_user,
        job_id=body.job_id,
        resume_file=resume,
        resume_id=resume_id,
        cover_letter=body.cover_letter,
        answers=_read_answers(answers),
        source=ApplicationSource(body.source),
        ip_address=get_client_ip(request),
    )

    background_tasks.add_task(announce_application, application.id)
    view = ApplicationSeekerView.model_validate(application)
    return ApplicationSubmitted(**view.model_dump(), message="Application submitted successfully")


# ── Listings (keep above /{application_id} routes) ──────────────────


@router.get("/me", response_model=MyApplicationsListResponse)
async def list_my_applications(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=MAX_PAGE_SIZE),
    status: ApplicationStatus | None = None,
    applied_from: datetime | None = None,
    applied_to: datetime | None = None,
    job_title: str | None = Query(None, max_length=200),
) -> MyApplicationsListResponse:
    """All applications of the authenticated job seeker (newest first)."""
    service = _get_application_service(session)
    items, total = await service.list_my_applications(
        user=current_user,
        status=status,
        applied_after=applied_from,
        applied_before=applied_to,
        job_title=job_title,
        page=page,
        limit=limit,
    )
    filters: dict[str, Any] = {
        key: value
        for key, value in {
            "status": status.value if status else None,
            "applied_from": applied_from.isoformat() if applied_from else None,
            "applied_to": applied_to.isoformat() if applied_to else None,
            "job_title": job_title,
        }.items()
        if value is not None
    }
    return MyApplicationsListResponse(
        items=[ApplicationSeekerView.model_validate(item) for item in items],
        **compute_pagination(total=total, page=page, limit=limit),
        filters=filters,
    )


@router.get("/company", response_model=CompanyApplicationsListResponse)
async def list_company_applications(
    current_user: User = Depends(require_employer),
    session: AsyncSession = Depends(get_db),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=MAX_PAGE_SIZE),
    company_id: uuid.UUID | None = None,
    job_id: uuid.UUID | None = None,
    status: ApplicationStatus | None = None,
    applicant: str | None = Query(None, max_length=200, description="Part of a name or email"),
    search: str | None = Query(
        None, max_length=200, description="Words in the name, email address or profile"
    ),
    city: str | None = Query(None, max_length=100),
    min_experience: int | None = Query(None, ge=0, le=60, description="Years"),
    applied_from: datetime | None = None,
    applied_to: datetime | None = None,
    upcoming_interviews: bool = Query(False, description="Only interviews that are to come"),
    sort_by: str = Query(
        "applied_at", pattern="^(applied_at|status|matching_skills|interview_date)$"
    ),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
) -> CompanyApplicationsListResponse:
    """Applications to the jobs of every company of this employer."""
    service = _get_application_service(session)
    items, total = await service.list_company_applications(
        user=current_user,
        company_id=company_id,
        job_id=job_id,
        status=status,
        applicant=applicant,
        search=search,
        city=city,
        min_experience=min_experience,
        applied_after=applied_from,
        applied_before=applied_to,
        upcoming_interviews=upcoming_interviews,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        limit=limit,
    )
    filters: dict[str, Any] = {
        key: value
        for key, value in {
            "company_id": str(company_id) if company_id else None,
            "job_id": str(job_id) if job_id else None,
            "applicant": applicant,
            "search": search,
            "city": city,
            "min_experience": min_experience,
            "status": status.value if status else None,
            "applied_from": applied_from.isoformat() if applied_from else None,
            "applied_to": applied_to.isoformat() if applied_to else None,
            "upcoming_interviews": upcoming_interviews or None,
            "sort_by": sort_by,
            "sort_order": sort_order,
        }.items()
        if value is not None
    }
    return CompanyApplicationsListResponse(
        items=[ApplicationEmployerView.model_validate(item) for item in items],
        **compute_pagination(total=total, page=page, limit=limit),
        filters=filters,
    )


@router.get("/company/export", dependencies=[rate_limit("export")])
async def export_company_applications(
    current_user: User = Depends(require_employer),
    session: AsyncSession = Depends(get_db),
    job_id: uuid.UUID | None = None,
    status: ApplicationStatus | None = None,
    search: str | None = Query(None, max_length=200),
    city: str | None = Query(None, max_length=100),
    min_experience: int | None = Query(None, ge=0, le=60),
    sort_by: str = Query("applied_at", pattern="^(applied_at|matching_skills)$"),
) -> Response:
    """The same list as an Excel file, up to 5,000 applications."""
    items, _ = await _get_application_service(session).list_company_applications(
        user=current_user,
        job_id=job_id,
        status=status,
        search=search,
        city=city,
        min_experience=min_experience,
        sort_by=sort_by,
        limit=MAX_EXPORT_SIZE,
    )
    contents = await run_in_threadpool(draw_applicants, items, current_user.language)
    return download(
        contents,
        file_name="applicants.xlsx",
        content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )


@router.get("/me/summary", response_model=ApplicantSummaryResponse)
async def summarize_my_applications(
    current_user: User = Depends(get_current_user), session: AsyncSession = Depends(get_db)
) -> ApplicantSummaryResponse:
    """Numbers for the job seeker's dashboard."""
    counts = await _get_application_service(session).summary_for_applicant(current_user)
    total = sum(counts.values())
    finished = sum(counts[status.value] for status in TERMINAL_STATUSES)
    return ApplicantSummaryResponse(total=total, active=total - finished, by_status=counts)


@router.get("/company/statistics", response_model=RecruitmentStatistics)
async def get_recruitment_statistics(
    company_id: uuid.UUID | None = None,
    current_user: User = Depends(require_employer),
    session: AsyncSession = Depends(get_db),
) -> RecruitmentStatistics:
    """Numbers for the employer's dashboard, for one or all of their companies."""
    return RecruitmentStatistics.model_validate(
        await _get_application_service(session).statistics_for_owner(current_user, company_id)
    )


@router.patch("/status", response_model=ApplicationsMoved)
async def move_applications(
    body: ApplicationsMove,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_employer),
    session: AsyncSession = Depends(get_db),
) -> ApplicationsMoved:
    """Start the review of several applications, shortlist them or reject them.

    Each applicant is told, as for a single change. Applications whose status
    does not allow the step are skipped."""
    status = ApplicationStatus(body.status)
    moved = await _get_application_service(session).move_applications(
        user=current_user, application_ids=body.application_ids, status=status
    )
    for application_id in moved.changed:
        background_tasks.add_task(announce_application_status, application_id, status)
    return moved


# ── Detail & management ─────────────────────────────────────────────


@router.get(
    "/{application_id}", response_model=ApplicationEmployerDetail | ApplicationSeekerDetail
)
async def get_application_details(
    application_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> Any:
    """Full application details.

    Applicants never see `employer_notes`; employers see them for
    applications to their own jobs. Unauthorized viewers get a 404.
    """
    service = _get_application_service(session)
    application, is_applicant = await service.get_application_for_viewer(
        user=current_user, application_id=application_id
    )
    if is_applicant:
        return ApplicationSeekerDetail.model_validate(application)
    return ApplicationEmployerDetail.from_application(application)


@router.get("/{application_id}/resume")
async def download_application_resume(
    application_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> Response:
    """The CV that was sent. Only for the applicant and the employer."""
    resume = await _get_application_service(session).get_resume(
        user=current_user, application_id=application_id
    )
    return download(
        resume.contents, file_name=resume.file_name, content_type=resume.content_type
    )


@router.patch("/{application_id}/status", response_model=ApplicationEmployerView)
async def update_application_status(
    application_id: uuid.UUID,
    body: ApplicationStatusUpdate,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> ApplicationEmployerView:
    """Move an application through the hiring pipeline (employer only).

    Allowed transitions:
        applied → viewed → shortlisted → interviewed → offered → hired
    plus rejection from any active stage.
    """
    service = _get_application_service(session)
    application = await service.update_application_status(
        user=current_user,
        application_id=application_id,
        data=body.model_dump(exclude_unset=True),
    )

    background_tasks.add_task(
        announce_application_status, application.id, ApplicationStatus(application.status)
    )
    return ApplicationEmployerView.model_validate(application)


@router.put("/{application_id}/interview", response_model=ApplicationEmployerDetail)
async def set_interview(
    application_id: uuid.UUID,
    body: InterviewUpdate,
    request: Request,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_employer),
    session: AsyncSession = Depends(get_db),
) -> ApplicationEmployerDetail:
    """Set or change the time and place of an interview.

    The applicant is told, and is asked to confirm again."""
    await enforce_rate_limit(request, "message", caller=str(current_user.id))
    application, before, is_new = await _get_application_service(session).set_interview(
        user=current_user, application_id=application_id, **body.model_dump()
    )
    if is_new:
        background_tasks.add_task(announce_interview, application.id, before is not None)
    return ApplicationEmployerDetail.from_application(application)


@router.post("/{application_id}/interview/confirm", response_model=ApplicationSeekerDetail)
async def confirm_interview(
    application_id: uuid.UUID,
    body: InterviewConfirm,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> ApplicationSeekerDetail:
    """The applicant will come. A 409 means that the time has changed."""
    application, is_new = await _get_application_service(session).confirm_interview(
        user=current_user, application_id=application_id, interview_date=body.interview_date
    )
    if is_new:
        background_tasks.add_task(announce_interview_confirmed, application.id)
    return ApplicationSeekerDetail.model_validate(application)


@router.patch("/{application_id}/notes", response_model=ApplicationEmployerDetail)
async def update_application_notes(
    application_id: uuid.UUID,
    body: ApplicationNotesUpdate,
    current_user: User = Depends(require_employer),
    session: AsyncSession = Depends(get_db),
) -> ApplicationEmployerDetail:
    """The employer's private notes. Applicants never see them."""
    application = await _get_application_service(session).update_notes(
        user=current_user, application_id=application_id, notes=body.employer_notes
    )
    return ApplicationEmployerDetail.from_application(application)


@router.patch("/{application_id}/withdraw", response_model=ApplicationActionResponse)
async def withdraw_application(
    application_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
    body: ApplicationWithdraw | None = None,
) -> ApplicationActionResponse:
    """Withdraw an active application (applicant only).

    A withdrawn or rejected application allows re-applying later.
    """
    service = _get_application_service(session)
    application = await service.withdraw_application(
        user=current_user, application_id=application_id
    )

    background_tasks.add_task(announce_withdrawal, application.id)
    return ApplicationActionResponse(
        id=application.id,
        status=application.status,
        detail="Application withdrawn",
    )
