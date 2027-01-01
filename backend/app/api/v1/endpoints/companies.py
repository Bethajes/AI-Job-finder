import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, File, Query, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.dependencies import require_job_seeker
from app.core.database import get_db
from app.core.pagination import compute_pagination
from app.core.rate_limit import rate_limit
from app.dependencies.company import require_employer
from app.models.company import Company
from app.models.user import User
from app.schemas.company import (
    CompanyCreate,
    CompanyListResponse,
    CompanyUpdate,
    InvitationCreate,
    OwnCompany,
    PublicCompany,
    PublicCompanyListItem,
    ReceivedInvitation,
    Team,
    TeamInvitation,
    VerificationRequest,
)
from app.schemas.profile import ProfileCompletenessResponse
from app.services.company_service import CompanyService
from app.services.notification_service import send_company_invitation
from app.services.profile_service import company_completeness
from app.services.team_service import TeamService

router = APIRouter(prefix="/companies", tags=["companies"])


def get_service(session: AsyncSession = Depends(get_db)) -> CompanyService:
    return CompanyService(session)


def get_teams(session: AsyncSession = Depends(get_db)) -> TeamService:
    return TeamService(session)


def _with_jobs(company: Company, open_jobs: int) -> PublicCompanyListItem:
    public = PublicCompany.model_validate(company)
    return PublicCompanyListItem(**public.model_dump(), open_jobs=open_jobs)


# ── The employer's own companies (above /{slug}) ────────────────────


@router.get("/me", response_model=list[OwnCompany])
async def list_my_companies(
    user: User = Depends(require_employer), service: CompanyService = Depends(get_service)
):
    return await service.list_own(user)


@router.post("", response_model=OwnCompany, status_code=201)
async def create_company(
    body: CompanyCreate,
    user: User = Depends(require_employer),
    service: CompanyService = Depends(get_service),
):
    return await service.create(user, body.model_dump(exclude_unset=True))


@router.get("/me/{company_id}", response_model=OwnCompany)
async def get_my_company(
    company_id: uuid.UUID,
    user: User = Depends(require_employer),
    service: CompanyService = Depends(get_service),
):
    return await service.get_own(user, company_id)


@router.patch("/me/{company_id}", response_model=OwnCompany)
async def update_my_company(
    company_id: uuid.UUID,
    body: CompanyUpdate,
    user: User = Depends(require_employer),
    service: CompanyService = Depends(get_service),
):
    return await service.update(user, company_id, body.model_dump(exclude_unset=True))


@router.get("/me/{company_id}/completeness", response_model=ProfileCompletenessResponse)
async def get_company_completeness(
    company_id: uuid.UUID,
    user: User = Depends(require_employer),
    service: CompanyService = Depends(get_service),
):
    score, missing = company_completeness(await service.get_own(user, company_id))
    return ProfileCompletenessResponse(completeness=score, missing_fields=missing)


@router.put("/me/{company_id}/logo", response_model=OwnCompany, dependencies=[rate_limit("upload")])
async def upload_logo(
    company_id: uuid.UUID,
    file: UploadFile = File(...),
    user: User = Depends(require_employer),
    service: CompanyService = Depends(get_service),
):
    """JPEG, PNG or WebP up to 5 MB. Scaled to fit 512 x 512."""
    return await service.set_logo(user, company_id, file)


@router.delete("/me/{company_id}/logo", response_model=OwnCompany)
async def remove_logo(
    company_id: uuid.UUID,
    user: User = Depends(require_employer),
    service: CompanyService = Depends(get_service),
):
    return await service.remove_logo(user, company_id)


@router.post("/me/{company_id}/verification", response_model=OwnCompany)
async def request_verification(
    company_id: uuid.UUID,
    body: VerificationRequest,
    user: User = Depends(require_employer),
    service: CompanyService = Depends(get_service),
):
    """Ask an administrator to confirm that the company is real."""
    return await service.request_verification(user, company_id, **body.model_dump())


# ── Team ────────────────────────────────────────────────────────────


@router.get("/me/{company_id}/team", response_model=Team)
async def get_team(
    company_id: uuid.UUID,
    user: User = Depends(require_employer),
    teams: TeamService = Depends(get_teams),
):
    owner, members, invitations = await teams.get_team(user, company_id)
    return {
        "owner": owner,
        "members": [member.user for member in members],
        "invitations": invitations,
    }


@router.post(
    "/me/{company_id}/invitations",
    response_model=TeamInvitation,
    status_code=201,
    dependencies=[rate_limit("invite")],
)
async def invite_to_team(
    company_id: uuid.UUID,
    body: InvitationCreate,
    background_tasks: BackgroundTasks,
    user: User = Depends(require_employer),
    teams: TeamService = Depends(get_teams),
):
    """Email an invitation, for the owner. Inviting again renews it."""
    invitation = await teams.invite(user, company_id, body.email)
    background_tasks.add_task(
        send_company_invitation,
        invitation.id,
        f"{user.first_name} {user.last_name}",
        user.language,
    )
    return invitation


@router.delete("/me/{company_id}/invitations/{invitation_id}", status_code=204)
async def cancel_invitation(
    company_id: uuid.UUID,
    invitation_id: uuid.UUID,
    user: User = Depends(require_employer),
    teams: TeamService = Depends(get_teams),
) -> None:
    await teams.cancel_invitation(user, company_id, invitation_id)


@router.delete("/me/{company_id}/members/{user_id}", status_code=204)
async def remove_member(
    company_id: uuid.UUID,
    user_id: uuid.UUID,
    user: User = Depends(require_employer),
    teams: TeamService = Depends(get_teams),
) -> None:
    """The owner can remove anyone. Members can leave."""
    await teams.remove_member(user, company_id, user_id)


@router.get("/invitations", response_model=list[ReceivedInvitation])
async def list_received_invitations(
    user: User = Depends(require_employer), teams: TeamService = Depends(get_teams)
):
    """Open invitations to the user's email address, once it is confirmed."""
    return await teams.list_invitations(user)


@router.post("/invitations/{invitation_id}/accept", status_code=204)
async def accept_invitation(
    invitation_id: uuid.UUID,
    user: User = Depends(require_employer),
    teams: TeamService = Depends(get_teams),
) -> None:
    await teams.answer_invitation(user, invitation_id, accept=True)


@router.post("/invitations/{invitation_id}/decline", status_code=204)
async def decline_invitation(
    invitation_id: uuid.UUID,
    user: User = Depends(require_employer),
    teams: TeamService = Depends(get_teams),
) -> None:
    await teams.answer_invitation(user, invitation_id, accept=False)


# ── Job seekers ─────────────────────────────────────────────────────


@router.get("/followed", response_model=list[PublicCompanyListItem])
async def list_followed_companies(
    user: User = Depends(require_job_seeker), service: CompanyService = Depends(get_service)
):
    return [
        _with_jobs(company, open_jobs) for company, open_jobs in await service.list_followed(user)
    ]


@router.put("/{company_id}/follow", status_code=204)
async def follow_company(
    company_id: uuid.UUID,
    user: User = Depends(require_job_seeker),
    service: CompanyService = Depends(get_service),
) -> None:
    """The person hears about each new job of this company."""
    await service.follow(user, company_id)


@router.delete("/{company_id}/follow", status_code=204)
async def unfollow_company(
    company_id: uuid.UUID,
    user: User = Depends(require_job_seeker),
    service: CompanyService = Depends(get_service),
) -> None:
    await service.unfollow(user, company_id)


# ── Public ──────────────────────────────────────────────────────────


@router.get("", response_model=CompanyListResponse)
async def search_companies(
    q: str | None = Query(None, max_length=100),
    industry: str | None = Query(None, max_length=100),
    city: str | None = Query(None, max_length=100),
    verified: bool | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    service: CompanyService = Depends(get_service),
):
    rows, total = await service.search_public(
        q=q, industry=industry, city=city, verified=verified, page=page, limit=limit
    )
    return CompanyListResponse(
        items=[_with_jobs(company, open_jobs) for company, open_jobs in rows],
        **compute_pagination(total=total, page=page, limit=limit),
    )


@router.get("/{slug}", response_model=PublicCompanyListItem)
async def get_company(slug: str, service: CompanyService = Depends(get_service)):
    return _with_jobs(*await service.get_public(slug))
