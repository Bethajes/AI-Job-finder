"""Who works on a company's jobs.

The owner invites an email address. Whoever confirmed that address on an employer
account can accept. Members do everything with jobs and applicants, and edit the
company; the team and the verification stay with the owner.
"""

import uuid
from collections.abc import Sequence
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import (
    BadRequestException,
    ConflictException,
    ForbiddenException,
    NotFoundException,
)
from app.models.company import Company
from app.models.company_team import INVITATION_DAYS, CompanyInvitation, CompanyMember
from app.models.user import User
from app.repositories.company_repository import CompanyRepository

MAX_TEAM_SIZE = 20


class TeamService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.companies = CompanyRepository(session)

    # ── The team ────────────────────────────────────────────────────

    async def get_team(
        self, user: User, company_id: uuid.UUID
    ) -> tuple[User, Sequence[CompanyMember], Sequence[CompanyInvitation]]:
        """Owner, members and open invitations. Only the owner sees invitations."""
        company = await self._get_company(user, company_id)
        owner = await self.session.get_one(User, company.owner_id)
        members = await self.session.scalars(
            select(CompanyMember)
            .where(CompanyMember.company_id == company_id)
            .options(selectinload(CompanyMember.user))
            .order_by(CompanyMember.created_at)
        )
        invitations: Sequence[CompanyInvitation] = []
        if company.owner_id == user.id:
            invitations = (
                await self.session.scalars(
                    select(CompanyInvitation)
                    .where(
                        CompanyInvitation.company_id == company_id,
                        CompanyInvitation.expires_at > datetime.now(UTC),
                    )
                    .order_by(CompanyInvitation.created_at)
                )
            ).all()
        return owner, members.all(), invitations

    async def remove_member(self, user: User, company_id: uuid.UUID, member_id: uuid.UUID) -> None:
        """The owner removes anyone; members can leave."""
        company = await self._get_company(user, company_id)
        if user.id not in (company.owner_id, member_id):
            raise ForbiddenException(detail="Only the owner can remove other people")
        result = await self.session.execute(
            delete(CompanyMember).where(
                CompanyMember.company_id == company_id, CompanyMember.user_id == member_id
            )
        )
        if not result.rowcount:
            raise NotFoundException(detail="This person is not in the team")
        await self.session.commit()

    # ── Inviting ────────────────────────────────────────────────────

    async def invite(self, user: User, company_id: uuid.UUID, email: str) -> CompanyInvitation:
        """Inviting the same address again renews the invitation."""
        company = await self._get_company(user, company_id, owner_only=True)
        if not company.is_active:
            raise ForbiddenException(detail="This company is suspended")
        owner, members, invitations = await self.get_team(user, company_id)
        if email in {owner.email, *(member.user.email for member in members)}:
            raise ConflictException(detail="This person is already in the team")
        others = [invitation for invitation in invitations if invitation.email != email]
        if 1 + len(members) + len(others) >= MAX_TEAM_SIZE:
            raise BadRequestException(detail=f"A team can have up to {MAX_TEAM_SIZE} people")
        expires_at = datetime.now(UTC) + timedelta(days=INVITATION_DAYS)
        invitation = await self.session.scalar(
            insert(CompanyInvitation)
            .values(id=uuid.uuid4(), company_id=company_id, email=email, expires_at=expires_at)
            .on_conflict_do_update(
                constraint="uq_company_invitations_company_email",
                set_={"expires_at": expires_at, "created_at": func.now()},
            )
            .returning(CompanyInvitation),
            execution_options={"populate_existing": True},
        )
        await self.session.commit()
        return invitation

    async def cancel_invitation(
        self, user: User, company_id: uuid.UUID, invitation_id: uuid.UUID
    ) -> None:
        await self._get_company(user, company_id, owner_only=True)
        await self.session.execute(
            delete(CompanyInvitation).where(
                CompanyInvitation.id == invitation_id, CompanyInvitation.company_id == company_id
            )
        )
        await self.session.commit()

    # ── Being invited ───────────────────────────────────────────────

    async def list_invitations(self, user: User) -> Sequence[CompanyInvitation]:
        # Without a confirmed address, anyone could register with somebody
        # else's and collect their invitations.
        if not user.is_verified:
            return []
        result = await self.session.scalars(
            select(CompanyInvitation)
            .join(Company, Company.id == CompanyInvitation.company_id)
            .where(
                CompanyInvitation.email == user.email,
                CompanyInvitation.expires_at > datetime.now(UTC),
                Company.is_active.is_(True),
            )
            .options(selectinload(CompanyInvitation.company))
            .order_by(CompanyInvitation.created_at)
        )
        return result.all()

    async def answer_invitation(self, user: User, invitation_id: uuid.UUID, *, accept: bool) -> None:
        invitation = next(
            (item for item in await self.list_invitations(user) if item.id == invitation_id), None
        )
        if invitation is None:
            raise NotFoundException(detail="This invitation is no longer open")
        if accept:
            await self.session.execute(
                insert(CompanyMember)
                .values(company_id=invitation.company_id, user_id=user.id)
                .on_conflict_do_nothing()
            )
        await self.session.delete(invitation)
        await self.session.commit()

    async def _get_company(
        self, user: User, company_id: uuid.UUID, *, owner_only: bool = False
    ) -> Company:
        company = await self.companies.get_managed(company_id, user.id)
        if company is None:
            raise NotFoundException(detail="Company not found")
        if owner_only and company.owner_id != user.id:
            raise ForbiddenException(detail="Only the owner of the company can do this")
        return company
