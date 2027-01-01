import uuid

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.exceptions import ForbiddenException, UnauthorizedException
from app.core.security import ACCESS_TOKEN_TYPE, verify_token
from app.models.user import User, UserRole
from app.services.auth_service import AuthService

bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    session: AsyncSession = Depends(get_db),
) -> User:
    """The signed-in user. Rejects tokens whose session has been ended."""
    if credentials is None:
        raise UnauthorizedException(detail="Not authenticated")
    payload = verify_token(credentials.credentials, expected_type=ACCESS_TOKEN_TYPE)
    try:
        user_id, session_id = uuid.UUID(payload["sub"]), uuid.UUID(payload["sid"])
    except (KeyError, ValueError):
        raise UnauthorizedException(detail="Invalid or expired token") from None

    user = await AuthService(session).authenticate(user_id=user_id, session_id=session_id)
    request.state.session_id = session_id
    return user


def get_session_id(request: Request, _user: User = Depends(get_current_user)) -> uuid.UUID:
    """Identifier of the current sign-in, for logout and password changes."""
    return request.state.session_id


async def get_optional_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    session: AsyncSession = Depends(get_db),
) -> User | None:
    """Like get_current_user but returns None instead of raising 401."""
    if credentials is None:
        return None
    try:
        return await get_current_user(request, credentials, session)
    except UnauthorizedException:
        return None


def require_job_seeker(user: User = Depends(get_current_user)) -> User:
    if user.role != UserRole.job_seeker:
        raise ForbiddenException(detail="Only job seekers have a job seeker profile")
    return user
