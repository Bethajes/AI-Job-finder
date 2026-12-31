import uuid
from collections.abc import Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import BadRequestException, ConflictException, NotFoundException
from app.models.saved_search import SavedSearch
from app.models.user import User
from app.repositories.saved_search_repository import SavedSearchRepository
from app.schemas.saved_search import SavedSearchFilters

MAX_SAVED_SEARCHES = 10


class SavedSearchService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repository = SavedSearchRepository(session)

    async def list(self, user: User) -> Sequence[SavedSearch]:
        return await self.repository.list_for_user(user.id)

    async def save(self, user: User, filters: SavedSearchFilters) -> SavedSearch:
        wanted = filters.stored()
        existing = await self.repository.list_for_user(user.id)
        if any(search.filters == wanted for search in existing):
            raise ConflictException(detail="You already saved this search")
        if len(existing) >= MAX_SAVED_SEARCHES:
            raise BadRequestException(
                detail=f"You can keep {MAX_SAVED_SEARCHES} searches. Remove one before adding another"
            )
        search = SavedSearch(user_id=user.id, filters=wanted)
        self.session.add(search)
        await self.session.commit()
        await self.session.refresh(search)
        return search

    async def remove(self, user: User, search_id: uuid.UUID) -> None:
        search = await self.repository.get_for_user(search_id, user.id)
        if search is None:
            raise NotFoundException(detail="Search not found")
        await self.session.delete(search)
        await self.session.commit()
