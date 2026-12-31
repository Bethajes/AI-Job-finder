"""The conversation inside an application."""

import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.dependencies import get_current_user
from app.core.database import get_db
from app.core.pagination import compute_pagination
from app.core.rate_limit import enforce_rate_limit, rate_limit
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.message import MessageCreate, MessageList, MessageReportCreate, MessageView
from app.services.message_service import MessageService
from app.services.notification_service import announce_message

router = APIRouter(prefix="/applications/{application_id}/messages", tags=["messages"])


@router.get("", response_model=MessageList)
async def list_messages(
    application_id: uuid.UUID,
    page: int = Query(1, ge=1),
    limit: int = Query(30, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> MessageList:
    """Newest first. Only for the applicant and the people of the company."""
    messages, total, is_applicant, can_write, is_blocked = await MessageService(
        session
    ).list_messages(user=current_user, application_id=application_id, page=page, limit=limit)
    return MessageList(
        items=[MessageView.for_viewer(message, is_applicant=is_applicant) for message in messages],
        can_write=can_write,
        is_blocked=is_blocked,
        **compute_pagination(total=total, page=page, limit=limit),
    )


@router.post("", response_model=MessageView, status_code=201)
async def send_message(
    application_id: uuid.UUID,
    body: MessageCreate,
    request: Request,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> MessageView:
    """Write to the other side. Refused after a rejection or a withdrawal."""
    await enforce_rate_limit(request, "message", caller=str(current_user.id))
    message, announce = await MessageService(session).send(
        user=current_user, application_id=application_id, body=body.body
    )
    if announce:
        background_tasks.add_task(announce_message, application_id, message.from_applicant)
    return MessageView.for_viewer(message, is_applicant=message.from_applicant)


@router.post("/read", status_code=204)
async def mark_messages_read(
    application_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> None:
    """Everything that the other side wrote has been seen."""
    await MessageService(session).mark_read(user=current_user, application_id=application_id)


@router.put("/block", status_code=204)
async def block_messages(
    application_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> None:
    """No more messages between this applicant and this company, in any application."""
    await MessageService(session).set_block(
        user=current_user, application_id=application_id, blocked=True
    )


@router.delete("/block", status_code=204)
async def unblock_messages(
    application_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> None:
    """Take back the block of your own side."""
    await MessageService(session).set_block(
        user=current_user, application_id=application_id, blocked=False
    )


@router.post(
    "/{message_id}/report",
    response_model=MessageResponse,
    status_code=201,
    dependencies=[rate_limit("report")],
)
async def report_message(
    application_id: uuid.UUID,
    message_id: uuid.UUID,
    body: MessageReportCreate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> MessageResponse:
    """Show one message of the other side to the administrators."""
    await MessageService(session).report(
        user=current_user,
        application_id=application_id,
        message_id=message_id,
        reason=body.reason,
        details=body.details,
    )
    return MessageResponse(message="Thank you. Our team will look at this message")
