"""Where uploaded bytes live: Cloudinary when configured, local disk otherwise.

Two kinds of file are kept strictly apart:

* **private** files (CVs) are only ever read by the API, after it has checked
  who is asking. In Cloudinary they are `authenticated` assets, whose address is
  useless without a signature.
* **public** files (logos, profile photos) have an address anyone can open.
"""

import asyncio
import logging
import uuid
from io import BytesIO
from pathlib import Path
from typing import Protocol

import httpx

from app.core.config import settings
from app.core.exceptions import AppException

logger = logging.getLogger(__name__)

PUBLIC_FILES_PATH = "/files/images"


class StorageError(AppException):
    def __init__(self, detail: str = "File storage is unavailable. Please try again later"):
        super().__init__(status_code=503, detail=detail)


class Storage(Protocol):
    async def save_private(self, key: str, contents: bytes) -> None: ...

    async def read_private(self, key: str) -> bytes | None: ...

    async def delete_private(self, key: str) -> None: ...

    async def save_image(self, folder: str, contents: bytes) -> str: ...

    async def delete_image(self, url: str) -> None: ...


class LocalStorage:
    """Files under UPLOAD_DIR. Needs a persistent volume in production."""

    def __init__(self, root: str | Path) -> None:
        self.root = Path(root).resolve()

    def path(self, area: str, key: str) -> Path:
        base = self.root / area
        target = (base / key).resolve()
        if not target.is_relative_to(base):
            raise StorageError("Invalid file name")
        return target

    @staticmethod
    def _write(target: Path, contents: bytes) -> None:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(contents)

    async def save_private(self, key: str, contents: bytes) -> None:
        await asyncio.to_thread(self._write, self.path("private", key), contents)

    async def read_private(self, key: str) -> bytes | None:
        target = self.path("private", key)
        return await asyncio.to_thread(lambda: target.read_bytes() if target.is_file() else None)

    async def delete_private(self, key: str) -> None:
        await asyncio.to_thread(self.path("private", key).unlink, missing_ok=True)

    async def save_image(self, folder: str, contents: bytes) -> str:
        name = f"{folder}/{uuid.uuid4().hex}.webp"
        await asyncio.to_thread(self._write, self.path("public", name), contents)
        return f"{settings.API_V1_PREFIX}{PUBLIC_FILES_PATH}/{name}"

    async def delete_image(self, url: str) -> None:
        prefix = f"{settings.API_V1_PREFIX}{PUBLIC_FILES_PATH}/"
        if url.startswith(prefix):
            target = self.path("public", url.removeprefix(prefix))
            await asyncio.to_thread(target.unlink, missing_ok=True)


class CloudinaryStorage:
    def __init__(self) -> None:
        import cloudinary

        cloudinary.config(
            cloud_name=settings.CLOUDINARY_CLOUD_NAME,
            api_key=settings.CLOUDINARY_API_KEY,
            api_secret=settings.CLOUDINARY_API_SECRET,
            secure=True,
        )

    @staticmethod
    async def _call(function, *args, **kwargs):
        # The SDK is synchronous, so it must not run on the event loop.
        try:
            return await asyncio.to_thread(function, *args, **kwargs)
        except Exception as exc:
            logger.error("Cloudinary request failed: %s", exc)
            raise StorageError() from exc

    async def save_private(self, key: str, contents: bytes) -> None:
        from cloudinary import uploader

        await self._call(
            uploader.upload,
            BytesIO(contents),
            public_id=key,
            resource_type="raw",
            type="authenticated",
            overwrite=False,
        )

    async def read_private(self, key: str) -> bytes | None:
        from cloudinary.utils import private_download_url

        url = private_download_url(key, "", resource_type="raw", type="authenticated")
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.get(url)
        except httpx.RequestError as exc:
            # The address is signed, so it must not reach the logs.
            logger.error("Cloudinary download failed: %s", type(exc).__name__)
            raise StorageError() from None
        if response.status_code == 404:
            return None
        if response.is_error:
            logger.error("Cloudinary download failed: status=%d", response.status_code)
            raise StorageError()
        return response.content

    async def delete_private(self, key: str) -> None:
        from cloudinary import uploader

        await self._call(uploader.destroy, key, resource_type="raw", type="authenticated")

    async def save_image(self, folder: str, contents: bytes) -> str:
        from cloudinary import uploader

        result = await self._call(
            uploader.upload,
            BytesIO(contents),
            public_id=f"{folder}/{uuid.uuid4().hex}",
            resource_type="image",
        )
        return result["secure_url"]

    async def delete_image(self, url: str) -> None:
        from cloudinary import uploader

        # https://res.cloudinary.com/<cloud>/image/upload/v123/<folder>/<id>.webp
        prefix = f"https://res.cloudinary.com/{settings.CLOUDINARY_CLOUD_NAME}/image/upload/"
        if not url.startswith(prefix):
            return
        parts = url.removeprefix(prefix).split("/")
        if parts[0].startswith("v") and parts[0][1:].isdigit():
            parts = parts[1:]
        await self._call(uploader.destroy, "/".join(parts).rsplit(".", 1)[0])


def uses_cloudinary() -> bool:
    return bool(
        settings.CLOUDINARY_CLOUD_NAME
        and settings.CLOUDINARY_API_KEY
        and settings.CLOUDINARY_API_SECRET
    )


def get_storage() -> Storage:
    return CloudinaryStorage() if uses_cloudinary() else LocalStorage(settings.UPLOAD_DIR)


async def delete_quietly(*, private: list[str | None] = (), images: list[str | None] = ()) -> None:
    """Remove files after their database rows are gone. Never raises: a leftover
    file is a smaller problem than failing a deletion that already happened."""
    storage = get_storage()
    for key in private:
        if key:
            try:
                await storage.delete_private(key)
            except Exception:
                logger.exception("Could not delete a private file")
    for url in images:
        if url:
            try:
                await storage.delete_image(url)
            except Exception:
                logger.exception("Could not delete an image")
