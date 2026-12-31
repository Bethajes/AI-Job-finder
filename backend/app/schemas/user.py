import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.user import UserRole
from app.schemas.auth import Language, NewPassword, PersonName, Phone


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    phone: str | None = None
    first_name: str
    last_name: str
    role: UserRole
    language: Language
    is_active: bool
    is_verified: bool
    created_at: datetime
    updated_at: datetime


class UserUpdate(BaseModel):
    """Account details a user may change themselves."""

    model_config = ConfigDict(extra="forbid")

    first_name: PersonName | None = None
    last_name: PersonName | None = None
    phone: Phone = None
    language: Language | None = None

    @model_validator(mode="after")
    def only_the_phone_can_be_cleared(self) -> "UserUpdate":
        for name in ("first_name", "last_name", "language"):
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} cannot be empty")
        return self


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(max_length=1024)
    new_password: NewPassword


class DeleteAccountRequest(BaseModel):
    password: str = Field(max_length=1024)
