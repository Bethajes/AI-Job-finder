from typing import Literal

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db

router = APIRouter(tags=["health"])


@router.get("/health")
async def health() -> dict[str, Literal["ok"]]:
    """Basic liveness check."""
    return {"status": "ok"}

@router.get("/health/ready")
async def ready(session: AsyncSession = Depends(get_db)) -> dict[str, Literal["ok"]]:
    """Ready for traffic: the database answers. Fails with 500 otherwise."""
    await session.execute(text("SELECT 1"))
    return {"status": "ok"}
