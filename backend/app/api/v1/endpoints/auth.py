import uuid
from datetime import UTC, datetime
from urllib.parse import urlencode

from fastapi import APIRouter, BackgroundTasks, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.dependencies import get_current_user, get_session_id
from app.core.config import settings
from app.core.database import get_db
from app.core.exceptions import BadRequestException, UnauthorizedException
from app.core.rate_limit import limit_login_attempts, rate_limit
from app.core.security import (
    EMAIL_VERIFICATION_TOKEN_TYPE,
    create_email_verification_token,
    verify_token,
)
from app.models.user import User, UserRole
from app.repositories.user_repository import UserRepository
from app.schemas.auth import (
    ForgotPasswordRequest,
    MessageResponse,
    RefreshTokenRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserCreate,
    UserLogin,
    VerifyEmailRequest,
)
from app.schemas.user import UserResponse
from app.services.auth_service import AuthService
from app.services.email_service import EmailService
from app.utils.email_templates import (
    password_changed_html,
    password_reset_html,
    resend_verification_html,
    verification_email_html,
    welcome_email_html,
)

router = APIRouter(prefix="/auth", tags=["auth"])

email_service = EmailService()


def _web_url(path: str, token: str) -> str:
    return f"{settings.WEB_APP_URL.rstrip('/')}/{path}?{urlencode({'token': token})}"


def _queue_email(
    background_tasks: BackgroundTasks,
    user: User,
    content: tuple[str, str],
    *,
    private: bool = False,
) -> None:
    """`private` is for emails with a link that opens the account."""
    subject, html = content
    send = email_service.send_private_email if private else email_service.send_email
    background_tasks.add_task(send, to=user.email, subject=subject, html=html)


def _verification_url(user: User) -> str:
    return _web_url("verify-email", create_email_verification_token(str(user.id), user.email))


# ── Sign-in ─────────────────────────────────────────────────────────


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=201,
    dependencies=[rate_limit("auth")],
)
async def register(
    body: UserCreate,
    request: Request,
    background_tasks: BackgroundTasks,
    session: AsyncSession = Depends(get_db),
) -> TokenResponse:
    """Create a job seeker or employer account and sign in."""
    user, tokens = await AuthService(session).register(
        email=body.email,
        phone=body.phone,
        first_name=body.first_name,
        last_name=body.last_name,
        password=body.password,
        role=UserRole(body.role),
        language=body.language,
        accepts_terms=body.accepts_terms,
        user_agent=request.headers.get("user-agent"),
    )
    _queue_email(
        background_tasks,
        user,
        verification_email_html(user.language, _verification_url(user), user.first_name),
        private=True,
    )
    return tokens


@router.post("/login", response_model=TokenResponse, dependencies=[rate_limit("auth")])
async def login(
    body: UserLogin, request: Request, session: AsyncSession = Depends(get_db)
) -> TokenResponse:
    await limit_login_attempts(request, body.email)
    _user, tokens = await AuthService(session).login(
        email=body.email,
        password=body.password,
        user_agent=request.headers.get("user-agent"),
    )
    return tokens


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(
    body: RefreshTokenRequest, session: AsyncSession = Depends(get_db)
) -> TokenResponse:
    """Exchange a refresh token for a new pair. Each refresh token works once."""
    return await AuthService(session).refresh(refresh_token=body.refresh_token)


@router.post("/logout", status_code=204)
async def logout(
    session_id: uuid.UUID = Depends(get_session_id), session: AsyncSession = Depends(get_db)
) -> None:
    """End this session. Its access and refresh tokens stop working at once."""
    await AuthService(session).logout(session_id)


@router.post("/logout-all", status_code=204)
async def logout_everywhere(
    current_user: User = Depends(get_current_user), session: AsyncSession = Depends(get_db)
) -> None:
    """End every session of the current user."""
    await AuthService(session).logout_everywhere(current_user)


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)) -> User:
    return current_user


# ── Email verification ──────────────────────────────────────────────


@router.post("/verify-email", response_model=MessageResponse, dependencies=[rate_limit("auth")])
async def verify_email(
    body: VerifyEmailRequest,
    background_tasks: BackgroundTasks,
    session: AsyncSession = Depends(get_db),
) -> MessageResponse:
    invalid = BadRequestException(detail="Invalid or expired verification token")
    try:
        payload = verify_token(body.token, expected_type=EMAIL_VERIFICATION_TOKEN_TYPE)
        user = await UserRepository(session).get_by_id(uuid.UUID(payload["sub"]))
    except (UnauthorizedException, KeyError, ValueError):
        raise invalid from None
    if user is None or payload.get("email") != user.email:
        raise invalid
    if user.is_verified:
        return MessageResponse(message="Email is already verified")

    user.is_verified = True
    user.email_verified_at = datetime.now(UTC)
    await session.commit()
    _queue_email(background_tasks, user, welcome_email_html(user.language, user.first_name))
    return MessageResponse(message="Email verified successfully")


@router.post(
    "/resend-verification", response_model=MessageResponse, dependencies=[rate_limit("auth")]
)
async def resend_verification(
    background_tasks: BackgroundTasks, current_user: User = Depends(get_current_user)
) -> MessageResponse:
    if current_user.is_verified:
        return MessageResponse(message="Email is already verified")
    _queue_email(
        background_tasks,
        current_user,
        resend_verification_html(
            current_user.language, _verification_url(current_user), current_user.first_name
        ),
        private=True,
    )
    return MessageResponse(message="Verification email sent")


# ── Password reset ──────────────────────────────────────────────────


@router.post("/forgot-password", response_model=MessageResponse, dependencies=[rate_limit("auth")])
async def forgot_password(
    body: ForgotPasswordRequest,
    background_tasks: BackgroundTasks,
    session: AsyncSession = Depends(get_db),
) -> MessageResponse:
    """Email a reset link. The answer never reveals whether the account exists."""
    result = await AuthService(session).create_reset_token(body.email)
    if result is not None:
        user, token = result
        _queue_email(
            background_tasks,
            user,
            password_reset_html(
                user.language, _web_url("reset-password", token), user.first_name
            ),
            private=True,
        )
    return MessageResponse(
        message="If an account exists for this email, a reset link is on its way"
    )


@router.post("/reset-password", response_model=MessageResponse, dependencies=[rate_limit("auth")])
async def reset_password(
    body: ResetPasswordRequest,
    background_tasks: BackgroundTasks,
    session: AsyncSession = Depends(get_db),
) -> MessageResponse:
    """Set a new password from an emailed link and end every session."""
    user = await AuthService(session).reset_password(
        token=body.token, new_password=body.new_password
    )
    _queue_email(background_tasks, user, password_changed_html(user.language, user.first_name))
    return MessageResponse(message="Password updated. Please sign in with your new password")
