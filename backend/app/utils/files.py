"""Checks on uploaded files. The client's name and content type are only hints;
what counts is what the bytes are."""

import re
import zipfile
from dataclasses import dataclass
from io import BytesIO

from fastapi import UploadFile
from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.exceptions import BadRequestException

MAX_UPLOAD_BYTES = 5 * 1024 * 1024
MAX_IMAGE_PIXELS = 40_000_000
IMAGE_SIZE = (512, 512)

CV_CONTENT_TYPES = {
    ".pdf": "application/pdf",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


@dataclass(frozen=True)
class Document:
    file_name: str
    extension: str
    contents: bytes

    @property
    def content_type(self) -> str:
        return CV_CONTENT_TYPES[self.extension]


async def _read_limited(file: UploadFile) -> bytes:
    # Read one byte past the limit so an oversized file never fills memory.
    contents = await file.read(MAX_UPLOAD_BYTES + 1)
    if not contents:
        raise BadRequestException(detail="The file is empty")
    if len(contents) > MAX_UPLOAD_BYTES:
        raise BadRequestException(
            detail=f"The file is too large. The limit is {MAX_UPLOAD_BYTES // 1024 // 1024} MB"
        )
    return contents


def _document_extension(contents: bytes) -> str | None:
    if contents.startswith(b"%PDF-"):
        return ".pdf"
    if contents.startswith(b"PK\x03\x04"):
        try:
            with zipfile.ZipFile(BytesIO(contents)) as archive:
                return ".docx" if "word/document.xml" in archive.namelist() else None
        except zipfile.BadZipFile:
            return None
    # Old Word files are OLE containers, which name their streams in UTF-16.
    is_ole = contents.startswith(b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1")
    if is_ole and "WordDocument".encode("utf-16-le") in contents:
        return ".doc"
    return None


def safe_file_name(name: str | None, extension: str) -> str:
    stem = re.sub(r"\.[A-Za-z0-9]{1,5}$", "", (name or "").replace("\\", "/").split("/")[-1])
    stem = re.sub(r"[^\w .()-]", "", stem).strip(" .")[:100]
    return f"{stem or 'CV'}{extension}"


async def read_cv(file: UploadFile) -> Document:
    contents = await _read_limited(file)
    extension = _document_extension(contents)
    if extension is None:
        raise BadRequestException(detail="Upload your CV as a PDF or Word document")
    return Document(safe_file_name(file.filename, extension), extension, contents)


async def read_image(file: UploadFile) -> bytes:
    """Re-encode the picture as a small WebP.

    This keeps pages light on slow connections, removes metadata such as the
    place a photo was taken, and drops anything hidden in the file.
    """
    contents = await _read_limited(file)
    invalid = BadRequestException(detail="Upload a JPEG, PNG or WebP image")
    try:
        with Image.open(BytesIO(contents), formats=("JPEG", "PNG", "WEBP")) as image:
            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise BadRequestException(detail="The image has too many pixels")
            upright = ImageOps.exif_transpose(image)
            has_alpha = "A" in upright.getbands() or "transparency" in upright.info
            picture = upright.convert("RGBA" if has_alpha else "RGB")
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError):
        raise invalid from None
    picture.thumbnail(IMAGE_SIZE)
    output = BytesIO()
    picture.save(output, format="WEBP", quality=82)
    return output.getvalue()
