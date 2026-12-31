from urllib.parse import quote

from fastapi import Response


def download(contents: bytes, *, file_name: str, content_type: str) -> Response:
    """A private file. Always saved, never rendered by the browser on our origin."""
    ascii_name = file_name.encode("ascii", "ignore").decode().replace('"', "") or "file"
    return Response(
        contents,
        media_type=content_type,
        headers={
            "Content-Disposition": (
                f"attachment; filename=\"{ascii_name}\"; filename*=UTF-8''{quote(file_name)}"
            ),
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )
