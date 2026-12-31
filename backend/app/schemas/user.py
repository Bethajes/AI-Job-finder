import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.user import UserRole


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    phone: str | None = None
    first_name: str
    last_name: str
    role: UserRole
    is_active: bool
    is_verified: bool
    created_at: datetime
    updated_at: datetime


class UserUpdate(BaseModel):
    first_name: str | None = Field(None, min_length=1, max_length=100)
    last_name: str | None = Field(None, min_length=1, max_length=100)
    phone: str | None = Field(None, max_length=20)
    email: EmailStr | None = None


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8, max_length=128)


class JobSeekerProfileCreate(BaseModel):
    title: str | None = Field(None, max_length=200)
    bio: str | None = None
    skills: list[str] | None = None
    experience_years: int | None = Field(None, ge=0, le=60)
    education: list[dict[str, Any]] | None = None
    work_experience: list[dict[str, Any]] | None = None
    city: str | None = Field(None, max_length=100)
    country: str | None = Field(None, max_length=100)
    address: str | None = Field(None, max_length=255)
    resume_url: str | None = Field(None, max_length=500)


class JobSeekerProfileUpdate(BaseModel):
    title: str | None = Field(None, max_length=200)
    bio: str | None = None
    skills: list[str] | None = None
    experience_years: int | None = Field(None, ge=0, le=60)
    education: list[dict[str, Any]] | None = None
    work_experience: list[dict[str, Any]] | None = None
    city: str | None = Field(None, max_length=100)
    country: str | None = Field(None, max_length=100)
    address: str | None = Field(None, max_length=255)
    resume_url: str | None = Field(None, max_length=500)


class JobSeekerProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    title: str | None = None
    bio: str | None = None
    skills: list[str] | None = None
    experience_years: int | None = None
    education: list[dict[str, Any]] | None = None
    work_experience: list[dict[str, Any]] | None = None
    city: str | None = None
    country: str | None = None
    address: str | None = None
    resume_url: str | None = None
    created_at: datetime
    updated_at: datetime


class CompanyCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: str | None = None
    logo_url: str | None = Field(None, max_length=500)
    city: str | None = Field(None, max_length=100)
    country: str | None = Field(None, max_length=100)
    address: str | None = Field(None, max_length=255)
    industry: str | None = Field(None, max_length=100)


class CompanyUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=255)
    description: str | None = None
    logo_url: str | None = Field(None, max_length=500)
    city: str | None = Field(None, max_length=100)
    country: str | None = Field(None, max_length=100)
    address: str | None = Field(None, max_length=255)
    industry: str | None = Field(None, max_length=100)


class CompanyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    owner_id: uuid.UUID
    name: str
    slug: str
    description: str | None = None
    logo_url: str | None = None
    city: str | None = None
    country: str | None = None
    address: str | None = None
    industry: str | None = None
    is_verified: bool
    is_active: bool
    created_at: datetime
    updated_at: datetime
