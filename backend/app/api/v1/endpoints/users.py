"""The signed-in user's own account."""

import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.dependencies import get_current_user, get_session_id
from app.api.v1.responses import download
from app.core.database import get_db
from app.core.rate_limit import enforce_rate_limit, rate_limit
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.user import (
    ChangePasswordRequest,
    DeleteAccountRequest,
    UserResponse,
    UserUpdate,
)
from app.services.auth_service import AuthService
from app.services.email_service import EmailService
from app.services.personal_data_service import pack_personal_data
from app.utils.email_templates import password_changed_html

router = APIRouter(prefix="/users", tags=["users"])

email_service = EmailService()


@router.get("/me", response_model=UserResponse)
async def get_my_account(current_user: User = Depends(get_current_user)) -> User:
    return current_user


@router.patch("/me", response_model=UserResponse)
async def update_my_account(
    body: UserUpdate,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> User:
    """Update name, phone or language. Only the fields that are sent change."""
    return await AuthService(session).update_account(
        current_user, body.model_dump(exclude_unset=True)
    )


@router.get("/me/data")
async def download_my_data(
    request: Request,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> Response:
    """Everything that is kept about the user, with their CVs, as a ZIP file."""
    await enforce_rate_limit(request, "personal_data", caller=str(current_user.id))
    return download(
        await pack_personal_data(session, current_user),
        file_name="jobfinder-my-data.zip",
        content_type="application/zip",
    )


@router.post(
    "/me/change-password", response_model=MessageResponse, dependencies=[rate_limit("auth")]
)
async def change_password(
    body: ChangePasswordRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    session_id: uuid.UUID = Depends(get_session_id),
    session: AsyncSession = Depends(get_db),
) -> MessageResponse:
    """Change the password and sign out every other device."""
    await AuthService(session).change_password(
        current_user,
        current_password=body.current_password,
        new_password=body.new_password,
        session_id=session_id,
    )
    subject, html = password_changed_html(current_user.language, current_user.first_name)
    background_tasks.add_task(
        email_service.send_email, to=current_user.email, subject=subject, html=html
    )
    return MessageResponse(message="Password changed")


@router.delete("/me", status_code=204, dependencies=[rate_limit("auth")])
async def delete_my_account(
    body: DeleteAccountRequest,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> None:
    """Permanently delete the account and everything that belongs to it."""
    await AuthService(session).delete_account(current_user, password=body.password)
