"""Searches whose new jobs a job seeker wants to hear about."""

import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.dependencies import require_job_seeker
from app.core.database import get_db
from app.models.user import User
from app.schemas.saved_search import SavedSearchFilters, SavedSearchResponse
from app.services.saved_search_service import SavedSearchService

router = APIRouter(prefix="/saved-searches", tags=["saved-searches"])


def get_searches(session: AsyncSession = Depends(get_db)) -> SavedSearchService:
    return SavedSearchService(session)


@router.get("", response_model=list[SavedSearchResponse])
async def list_saved_searches(
    user: User = Depends(require_job_seeker),
    searches: SavedSearchService = Depends(get_searches),
):
    return await searches.list(user)


@router.post("", response_model=SavedSearchResponse, status_code=201)
async def save_search(
    filters: SavedSearchFilters,
    user: User = Depends(require_job_seeker),
    searches: SavedSearchService = Depends(get_searches),
):
    """The person hears about each new job that this search finds."""
    return await searches.save(user, filters)


@router.delete("/{search_id}", status_code=204)
async def remove_saved_search(
    search_id: uuid.UUID,
    user: User = Depends(require_job_seeker),
    searches: SavedSearchService = Depends(get_searches),
) -> None:
    await searches.remove(user, search_id)
