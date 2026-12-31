"""Reported jobs, reported messages and application monitoring."""

import uuid

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.client_ip import get_client_ip
from app.core.database import get_db
from app.core.enums import ApplicationStatus
from app.core.pagination import compute_pagination
from app.core.rate_limit import rate_limit
from app.dependencies.admin import require_admin
from app.models.job_report import ReportStatus
from app.models.user import User
from app.schemas.message import MessageReportList, MessageReportReview, MessageReportView
from app.schemas.report import (
    AdminApplicationItem,
    AdminApplicationList,
    JobReportList,
    JobReportReview,
    JobReportView,
)
from app.services.message_service import MessageService
from app.services.report_service import ReportService

router = APIRouter(
    prefix="/admin", tags=["admin"], dependencies=[rate_limit("admin"), Depends(require_admin)]
)


@router.get("/job-reports", response_model=JobReportList)
async def list_job_reports(
    status: ReportStatus | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    session: AsyncSession = Depends(get_db),
) -> JobReportList:
    reports, total = await ReportService(session).list_reports(
        status=status, page=page, limit=limit
    )
    return JobReportList(
        items=[JobReportView.model_validate(report) for report in reports],
        **compute_pagination(total=total, page=page, limit=limit),
    )


@router.patch("/job-reports/{report_id}", response_model=JobReportView)
async def review_job_report(
    report_id: uuid.UUID,
    body: JobReportReview,
    request: Request,
    admin: User = Depends(require_admin),
    session: AsyncSession = Depends(get_db),
) -> JobReportView:
    """Close a report. Taking the job down is a separate moderation action."""
    report = await ReportService(session).review(
        admin=admin,
        report_id=report_id,
        status=body.status,
        admin_notes=body.admin_notes,
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return JobReportView.model_validate(report)


@router.get("/message-reports", response_model=MessageReportList)
async def list_message_reports(
    status: ReportStatus | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    session: AsyncSession = Depends(get_db),
) -> MessageReportList:
    """Reported messages. Administrators cannot open the conversation around them."""
    reports, total = await MessageService(session).list_reports(
        status=status, page=page, limit=limit
    )
    return MessageReportList(
        items=[MessageReportView.model_validate(report) for report in reports],
        **compute_pagination(total=total, page=page, limit=limit),
    )


@router.patch("/message-reports/{report_id}", response_model=MessageReportView)
async def review_message_report(
    report_id: uuid.UUID,
    body: MessageReportReview,
    request: Request,
    admin: User = Depends(require_admin),
    session: AsyncSession = Depends(get_db),
) -> MessageReportView:
    """Close a report and, with `remove_message`, take the text away from both sides."""
    report = await MessageService(session).review(
        admin=admin,
        report_id=report_id,
        status=body.status,
        admin_notes=body.admin_notes,
        remove_message=body.remove_message,
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return MessageReportView.model_validate(report)


@router.get("/applications", response_model=AdminApplicationList)
async def list_applications(
    status: ApplicationStatus | None = None,
    search: str | None = Query(None, max_length=200, description="Job title or company"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    session: AsyncSession = Depends(get_db),
) -> AdminApplicationList:
    rows, total = await ReportService(session).list_applications(
        status=status, search=search, page=page, limit=limit
    )
    return AdminApplicationList(
        items=[AdminApplicationItem.model_validate(row) for row in rows],
        **compute_pagination(total=total, page=page, limit=limit),
    )
