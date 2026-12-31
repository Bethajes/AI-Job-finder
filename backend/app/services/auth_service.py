import hashlib
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import (
    BadRequestException,
    ConflictException,
    ForbiddenException,
    UnauthorizedException,
)
from app.core.security import (
    PASSWORD_RESET_TOKEN_TYPE,
    REFRESH_TOKEN_TYPE,
    create_access_token,
    create_password_reset_token,
    create_refresh_token,
    get_password_hash,
    verify_password,
    verify_token,
)
from app.models.auth_session import AuthSession
from app.models.user import User, UserRole
from app.repositories.auth_session_repository import AuthSessionRepository
from app.repositories.user_repository import UserRepository
from app.schemas.auth import TokenResponse

# A refresh token that was just replaced is still accepted for this long. It
# covers two tabs refreshing together and responses lost on a poor connection.
REFRESH_REUSE_GRACE = timedelta(seconds=30)

# Checked when the email is unknown, so both cases take the same time.
_DUMMY_HASH = get_password_hash("not-a-real-password")


def _password_fingerprint(user: User) -> str:
    """Changes with the password, which makes reset links single-use."""
    return hashlib.sha256(user.hashed_password.encode()).hexdigest()[:16]


class AuthService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.user_repo = UserRepository(session)
        self.session_repo = AuthSessionRepository(session)

    # ── Sign-in ─────────────────────────────────────────────────────

    async def register(
        self,
        *,
        email: str,
        phone: str | None,
        first_name: str,
        last_name: str,
        password: str,
        role: UserRole = UserRole.job_seeker,
        user_agent: str | None = None,
    ) -> tuple[User, TokenResponse]:
        if role == UserRole.admin:
            raise ForbiddenException(detail="Administrator accounts cannot be registered")
        if await self.user_repo.get_by_email(email) is not None:
            raise ConflictException(detail="An account with this email already exists")
        await self._ensure_phone_available(phone)

        try:
            user = await self.user_repo.create(
                email=email,
                phone=phone,
                first_name=first_name,
                last_name=last_name,
                hashed_password=get_password_hash(password),
                role=role.value,
            )
        except IntegrityError as exc:  # lost a race with an identical request
            await self.session.rollback()
            raise ConflictException(detail="An account with these details already exists") from exc
        tokens = await self._start_session(user, user_agent)
        await self.session.commit()
        return user, tokens

    async def login(
        self, *, email: str, password: str, user_agent: str | None = None
    ) -> tuple[User, TokenResponse]:
        user = await self.user_repo.get_by_email(email)
        valid = verify_password(password, user.hashed_password if user else _DUMMY_HASH)
        if user is None or not valid:
            raise UnauthorizedException(detail="Invalid email or password")
        if not user.is_active:
            raise UnauthorizedException(detail="This account has been deactivated")

        await self.user_repo.update_last_login(user)
        await self.session_repo.delete_expired(user.id)
        tokens = await self._start_session(user, user_agent)
        await self.session.commit()
        return user, tokens

    async def refresh(self, *, refresh_token: str) -> TokenResponse:
        """Exchange a refresh token for a new pair; each token works once.

        A token used again after the grace period means it was copied, so the
        whole session ends for both holders.
        """
        payload = verify_token(refresh_token, expected_type=REFRESH_TOKEN_TYPE)
        try:
            session_id, jti = uuid.UUID(payload["sid"]), uuid.UUID(payload["jti"])
        except (KeyError, ValueError) as exc:
            raise UnauthorizedException(detail="Invalid refresh token") from exc

        now = datetime.now(UTC)
        auth_session = await self.session_repo.get_for_update(session_id)
        if (
            auth_session is None
            or auth_session.revoked_at is not None
            or auth_session.expires_at <= now
        ):
            raise UnauthorizedException(detail="Session has ended. Please sign in again")

        if jti == auth_session.refresh_jti:
            auth_session.previous_jti = jti
            auth_session.refresh_jti = uuid.uuid4()
            auth_session.rotated_at = now
            auth_session.expires_at = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
        elif not (
            jti == auth_session.previous_jti
            and auth_session.rotated_at is not None
            and now - auth_session.rotated_at <= REFRESH_REUSE_GRACE
        ):
            auth_session.revoked_at = now
            await self.session.commit()
            raise UnauthorizedException(detail="Session has ended. Please sign in again")

        user = await self.user_repo.get_by_id(auth_session.user_id)
        if user is None or not user.is_active:
            raise UnauthorizedException(detail="This account has been deactivated")
        tokens = self._tokens(user, auth_session)
        await self.session.commit()
        return tokens

    async def logout(self, session_id: uuid.UUID) -> None:
        await self.session_repo.revoke(session_id)
        await self.session.commit()

    async def logout_everywhere(self, user: User) -> None:
        await self.session_repo.revoke_all(user.id)
        await self.session.commit()

    async def authenticate(self, *, user_id: uuid.UUID, session_id: uuid.UUID) -> User:
        user = await self.session_repo.get_active_user(session_id, user_id)
        if user is None:
            raise UnauthorizedException(detail="Session has ended. Please sign in again")
        if not user.is_active:
            raise UnauthorizedException(detail="This account has been deactivated")
        return user

    # ── Passwords ───────────────────────────────────────────────────

    async def create_reset_token(self, email: str) -> tuple[User, str] | None:
        user = await self.user_repo.get_by_email(email)
        if user is None or not user.is_active:
            return None
        return user, create_password_reset_token(str(user.id), _password_fingerprint(user))

    async def reset_password(self, *, token: str, new_password: str) -> User:
        invalid = BadRequestException(detail="This reset link is invalid or has expired")
        try:
            payload = verify_token(token, expected_type=PASSWORD_RESET_TOKEN_TYPE)
            user = await self.user_repo.get_by_id(uuid.UUID(payload["sub"]))
        except (UnauthorizedException, KeyError, ValueError):
            raise invalid from None
        if user is None or not user.is_active or payload.get("fp") != _password_fingerprint(user):
            raise invalid
        user.hashed_password = get_password_hash(new_password)
        await self.session_repo.revoke_all(user.id)
        await self.session.commit()
        return user

    async def change_password(
        self, user: User, *, current_password: str, new_password: str, session_id: uuid.UUID
    ) -> None:
        """Change the password and sign out every other device."""
        self._confirm_password(user, current_password)
        user.hashed_password = get_password_hash(new_password)
        await self.session_repo.revoke_all(user.id, except_id=session_id)
        await self.session.commit()

    # ── Account ─────────────────────────────────────────────────────

    async def update_account(self, user: User, data: dict) -> User:
        if data.get("phone") and data["phone"] != user.phone:
            await self._ensure_phone_available(data["phone"])
        try:
            await self.user_repo.update(user, **data)
            await self.session.commit()
        except IntegrityError as exc:
            await self.session.rollback()
            raise ConflictException(detail="This phone number is already in use") from exc
        return user

    async def delete_account(self, user: User, *, password: str) -> None:
        """Permanently delete the user with everything that belongs to them."""
        self._confirm_password(user, password)
        if user.role == UserRole.admin:
            raise ForbiddenException(detail="Administrator accounts cannot delete themselves")
        await self.user_repo.delete_by_id(user.id)
        await self.session.commit()

    # ── Helpers ─────────────────────────────────────────────────────

    @staticmethod
    def _confirm_password(user: User, password: str) -> None:
        if not verify_password(password, user.hashed_password):
            raise BadRequestException(detail="Current password is incorrect")

    async def _ensure_phone_available(self, phone: str | None) -> None:
        if phone and await self.user_repo.get_by_phone(phone) is not None:
            raise ConflictException(detail="This phone number is already in use")

    async def _start_session(self, user: User, user_agent: str | None) -> TokenResponse:
        auth_session = await self.session_repo.create(
            user_id=user.id,
            expires_at=datetime.now(UTC) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
            user_agent=user_agent,
        )
        return self._tokens(user, auth_session)

    @staticmethod
    def _tokens(user: User, auth_session: AuthSession) -> TokenResponse:
        subject, sid = str(user.id), str(auth_session.id)
        return TokenResponse(
            access_token=create_access_token(subject, session_id=sid),
            refresh_token=create_refresh_token(
                subject, session_id=sid, jti=str(auth_session.refresh_jti)
            ),
        )
