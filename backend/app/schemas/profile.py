import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ProfileCompletenessResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    completeness: int = Field(..., ge=0, le=100, description="Profile completeness percentage")
    missing_fields: list[str] = Field(..., description="List of field names still missing")


# ── Job Seeker Profile ──────────────────────────────────────────────


class JobSeekerProfileUpdate(BaseModel):
    title: str | None = Field(None, max_length=200)
    bio: str | None = Field(None, max_length=2000)
    skills: list[str] | None = Field(None, max_length=50)
    experience_years: int | None = Field(None, ge=0, le=60)
    education: list[dict[str, Any]] | None = None
    work_experience: list[dict[str, Any]] | None = None
    city: str | None = Field(None, max_length=100)
    country: str | None = Field(None, max_length=100)
    address: str | None = Field(None, max_length=255)
    resume_url: str | None = Field(None, max_length=500)
    profile_picture_url: str | None = Field(None, max_length=500)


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
    profile_picture_url: str | None = None
    profile_completeness: int | None = None
    created_at: datetime
    updated_at: datetime


# ── Company Profile ─────────────────────────────────────────────────


class CompanyProfileUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=255)
    description: str | None = Field(None, max_length=5000)
    logo_url: str | None = Field(None, max_length=500)
    city: str | None = Field(None, max_length=100)
    country: str | None = Field(None, max_length=100)
    address: str | None = Field(None, max_length=255)
    industry: str | None = Field(None, max_length=100)
    profile_picture_url: str | None = Field(None, max_length=500)


class CompanyProfileResponse(BaseModel):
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
    profile_picture_url: str | None = None
    profile_completeness: int | None = None
    created_at: datetime
    updated_at: datetime


# ── Photo Upload Response ───────────────────────────────────────────


class PhotoUploadResponse(BaseModel):
    url: str
    message: str = "Profile photo uploaded successfully"
