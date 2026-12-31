"""Public images kept on local disk. With Cloudinary, its CDN serves them."""

from fastapi import APIRouter
from fastapi.responses import FileResponse

from app.core.config import settings
from app.core.exceptions import NotFoundException
from app.core.storage import PUBLIC_FILES_PATH, LocalStorage

router = APIRouter(tags=["files"])


@router.get(PUBLIC_FILES_PATH + "/{folder}/{name}", response_class=FileResponse)
async def get_image(folder: str, name: str) -> FileResponse:
    path = LocalStorage(settings.UPLOAD_DIR).path("public", f"{folder}/{name}")
    if path.suffix != ".webp" or not path.is_file():
        raise NotFoundException(detail="Image not found")
    # Every upload gets a new name, so a stored copy never goes stale.
    return FileResponse(
        path,
        media_type="image/webp",
        headers={
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-Content-Type-Options": "nosniff",
        },
    )
