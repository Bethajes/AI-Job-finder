from fastapi import APIRouter, Response

from app.core.config import settings
from app.data import reference

router = APIRouter(prefix="/meta", tags=["reference data"])


@router.get("/reference")
async def get_reference_data(response: Response) -> dict:
    """Suggestions for pickers. Free text is accepted everywhere."""
    response.headers["Cache-Control"] = "public, max-age=86400"
    return {
        "country": "Ethiopia",
        "currency": "ETB",
        "regions": [
            {"name": name, "cities": cities} for name, cities in reference.REGIONS.items()
        ],
        "industries": reference.INDUSTRIES,
        "job_categories": reference.JOB_CATEGORIES,
        "languages": reference.LANGUAGES,
    }


@router.get("/about")
async def get_about(response: Response) -> dict[str, str | None]:
    """Where people find the terms and help. Empty until somebody provides them."""
    response.headers["Cache-Control"] = "public, max-age=300"
    return {
        "terms_url": settings.TERMS_URL or None,
        "privacy_url": settings.PRIVACY_URL or None,
        "support_email": settings.SUPPORT_EMAIL or None,
    }
