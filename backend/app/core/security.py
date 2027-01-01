from datetime import UTC, datetime, timedelta
from typing import Any

import bcrypt
import jwt

from app.core.config import settings
from app.core.exceptions import UnauthorizedException

# bcrypt only reads the first 72 bytes of its input. Hashes created earlier
# truncated silently, so keep doing it explicitly to stay compatible.
_BCRYPT_MAX_BYTES = 72

ACCESS_TOKEN_TYPE = "access"
REFRESH_TOKEN_TYPE = "refresh"
EMAIL_VERIFICATION_TOKEN_TYPE = "email_verification"
PASSWORD_RESET_TOKEN_TYPE = "password_reset"


def get_password_hash(password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    secret = password.encode("utf-8")[:_BCRYPT_MAX_BYTES]
    return bcrypt.hashpw(secret, bcrypt.gensalt(settings.BCRYPT_ROUNDS)).decode("ascii")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against its bcrypt hash."""
    secret = plain_password.encode("utf-8")[:_BCRYPT_MAX_BYTES]
    try:
        return bcrypt.checkpw(secret, hashed_password.encode("ascii"))
    except ValueError:
        # Not a bcrypt hash: treat as a failed login rather than a 500.
        return False


def _create_token(
    subject: str, token_type: str, expires_delta: timedelta, **claims: str | None
) -> str:
    """Encode a JWT for the given subject and token type."""
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": subject,
        "type": token_type,
        "iat": now,
        "exp": now + expires_delta,
        **{key: value for key, value in claims.items() if value is not None},
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_access_token(
    subject: str, *, session_id: str | None = None, expires_delta: timedelta | None = None
) -> str:
    delta = expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return _create_token(subject, ACCESS_TOKEN_TYPE, delta, sid=session_id)


def create_refresh_token(
    subject: str,
    *,
    session_id: str | None = None,
    jti: str | None = None,
    expires_delta: timedelta | None = None,
) -> str:
    delta = expires_delta or timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    return _create_token(subject, REFRESH_TOKEN_TYPE, delta, sid=session_id, jti=jti)


def create_email_verification_token(subject: str, email: str) -> str:
    return _create_token(subject, EMAIL_VERIFICATION_TOKEN_TYPE, timedelta(hours=24), email=email)


def create_password_reset_token(subject: str, fingerprint: str) -> str:
    return _create_token(subject, PASSWORD_RESET_TOKEN_TYPE, timedelta(hours=1), fp=fingerprint)


def verify_token(token: str, expected_type: str | None = None) -> dict[str, Any]:
    """Decode and validate a JWT, returning its payload.

    Raises UnauthorizedException when the token is invalid or expired.
    """
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
    except jwt.PyJWTError as exc:
        raise UnauthorizedException(detail="Invalid or expired token") from exc

    if expected_type is not None and payload.get("type") != expected_type:
        raise UnauthorizedException(detail="Token type is not valid for this operation")

    return payload