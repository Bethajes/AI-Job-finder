from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, EmailStr, Field, StringConstraints

from app.utils.phone import normalize_phone


def _password_fits_bcrypt(value: str) -> str:
    if len(value.encode("utf-8")) > 72:
        raise ValueError("Password must be at most 72 bytes long")
    return value


Email = Annotated[EmailStr, AfterValidator(str.lower)]
Language = Literal["en", "am"]
Phone = Annotated[str | None, AfterValidator(normalize_phone)]
PersonName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
NewPassword = Annotated[str, Field(min_length=8), AfterValidator(_password_fits_bcrypt)]


class UserCreate(BaseModel):
    email: Email
    first_name: PersonName
    last_name: PersonName
    phone: Phone = None
    password: NewPassword
    # Administrators are created with scripts/create_admin.py, never here.
    role: Literal["job_seeker", "employer"] = "job_seeker"
    language: Language = "en"
    # The terms and the privacy policy of `GET /meta/about`. Needed once there are any.
    accepts_terms: bool = False


class UserLogin(BaseModel):
    email: Email
    password: str = Field(max_length=1024)


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class RefreshTokenRequest(BaseModel):
    refresh_token: str


class VerifyEmailRequest(BaseModel):
    token: str


class ForgotPasswordRequest(BaseModel):
    email: Email


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: NewPassword


class MessageResponse(BaseModel):
    message: str
