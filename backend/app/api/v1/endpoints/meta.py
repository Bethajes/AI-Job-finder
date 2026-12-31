from fastapi import APIRouter, Response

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
