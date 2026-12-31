import re
import secrets
import unicodedata
import uuid
from collections.abc import Sequence
from datetime import UTC, datetime
from typing import Any

from fastapi import UploadFile
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import VerificationStatus
from app.core.exceptions import (
    BadRequestException,
    ConflictException,
    ForbiddenException,
    NotFoundException,
)
from app.core.storage import delete_quietly, get_storage
from app.models.company import Company
from app.models.user import User
from app.repositories.company_repository import CompanyRepository
from app.services.profile_service import company_completeness
from app.utils.files import read_image

MAX_COMPANIES_PER_EMPLOYER = 10
MAX_FOLLOWED = 100


def slugify(name: str) -> str:
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_name.lower()).strip("-")[:80].strip("-")
    # Names written only in Ge'ez script leave nothing to work with.
    if not slug or slug in {"me", "invitations", "followed"}:  # these are routes
        return f"company-{secrets.token_hex(3)}"
    return slug


class CompanyService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repository = CompanyRepository(session)

    # ── Public ──────────────────────────────────────────────────────

    async def get_public(self, slug: str) -> tuple[Company, int]:
        found = await self.repository.get_public(slug)
        if found is None:
            raise NotFoundException(detail="Company not found")
        return found

    async def search_public(
        self, *, page: int, limit: int, **filters: Any
    ) -> tuple[list[tuple[Company, int]], int]:
        return await self.repository.search_public(
            **filters, offset=(page - 1) * limit, limit=limit
        )

    # ── Job seekers ─────────────────────────────────────────────────

    async def list_followed(self, user: User) -> list[tuple[Company, int]]:
        return await self.repository.list_followed(user.id)

    async def follow(self, user: User, company_id: uuid.UUID) -> None:
        if not await self.repository.is_public(company_id):
            raise NotFoundException(detail="Company not found")
        if await self.repository.count_followed(user.id, besides=company_id) >= MAX_FOLLOWED:
            raise BadRequestException(
                detail=f"You can follow {MAX_FOLLOWED} companies. Stop following one first"
            )
        await self.repository.follow(user.id, company_id)
        await self.session.commit()

    async def unfollow(self, user: User, company_id: uuid.UUID) -> None:
        await self.repository.unfollow(user.id, company_id)
        await self.session.commit()

    # ── Owner and members ───────────────────────────────────────────

    async def list_own(self, user: User) -> Sequence[Company]:
        return await self.repository.list_managed(user.id)

    async def get_own(self, user: User, company_id: uuid.UUID) -> Company:
        company = await self.repository.get_managed(company_id, user.id)
        if company is None:
            raise NotFoundException(detail="Company not found")
        return company

    async def create(self, user: User, data: dict[str, Any]) -> Company:
        owned = await self.repository.list_owned(user.id)
        if len(owned) >= MAX_COMPANIES_PER_EMPLOYER:
            raise BadRequestException(
                detail=f"An account can have up to {MAX_COMPANIES_PER_EMPLOYER} companies"
            )
        if any(company.name.casefold() == data["name"].casefold() for company in owned):
            raise ConflictException(detail="You already have a company with this name")
        data.setdefault("country", "Ethiopia")
        company = Company(owner_id=user.id, slug=await self._free_slug(data["name"]), **data)
        self.session.add(company)
        try:
            await self.session.flush()
        except IntegrityError as exc:
            await self.session.rollback()
            raise ConflictException(detail="Could not create the company. Try again") from exc
        return await self._save(company)

    async def update(self, user: User, company_id: uuid.UUID, data: dict[str, Any]) -> Company:
        company = await self._get_editable(user, company_id)
        renamed = "name" in data and data["name"] != company.name
        for key, value in data.items():
            setattr(company, key, value)
        if renamed and company.is_verified:
            # The badge vouches for a name, so a new name needs a new check.
            company.is_verified = False
            company.verified_at = None
            company.verification_status = VerificationStatus.PENDING.value
            company.verification_submitted_at = datetime.now(UTC)
        return await self._save(company)

    async def set_logo(self, user: User, company_id: uuid.UUID, file: UploadFile) -> Company:
        company = await self._get_editable(user, company_id)
        contents = await read_image(file)
        previous = company.logo_url
        company.logo_url = await get_storage().save_image("logos", contents)
        company = await self._save(company)
        await delete_quietly(images=[previous])
        return company

    async def remove_logo(self, user: User, company_id: uuid.UUID) -> Company:
        company = await self._get_editable(user, company_id)
        previous = company.logo_url
        company.logo_url = None
        company = await self._save(company)
        await delete_quietly(images=[previous])
        return company

    async def request_verification(
        self, user: User, company_id: uuid.UUID, *, registration_number: str, note: str | None
    ) -> Company:
        company = await self._get_editable(user, company_id)
        if company.owner_id != user.id:
            raise ForbiddenException(detail="Only the owner of the company can do this")
        if company.is_verified:
            raise BadRequestException(detail="This company is already verified")
        company.registration_number = registration_number
        company.verification_note = note
        company.verification_status = VerificationStatus.PENDING.value
        company.verification_submitted_at = datetime.now(UTC)
        company.verification_feedback = None
        return await self._save(company)

    # ── Helpers ─────────────────────────────────────────────────────

    async def _get_editable(self, user: User, company_id: uuid.UUID) -> Company:
        company = await self.get_own(user, company_id)
        if not company.is_active:
            raise ForbiddenException(detail="This company is suspended")
        return company

    async def _free_slug(self, name: str) -> str:
        slug = slugify(name)
        taken = await self.repository.slugs_like(slug)
        if slug not in taken:
            return slug
        number = 2
        while f"{slug}-{number}" in taken:
            number += 1
        return f"{slug}-{number}"

    async def _save(self, company: Company) -> Company:
        company.profile_completeness, _ = company_completeness(company)
        await self.session.commit()
        await self.session.refresh(company)
        return company
