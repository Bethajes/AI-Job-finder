"""What happens around every request: size limit, id, log line, headers, errors.

Plain ASGI, because Starlette's BaseHTTPMiddleware would hold up streaming
responses and background tasks.
"""

import logging
import re
import time
import uuid

from fastapi import Request
from starlette.datastructures import MutableHeaders
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.client_ip import get_client_ip
from app.core.config import settings
from app.core.logs import request_id

logger = logging.getLogger("app.access")

# The largest upload is 5 MB; a form adds a little around it.
MAX_BODY_BYTES = 6 * 1024 * 1024

_REQUEST_ID = re.compile(r"[A-Za-z0-9._-]{1,64}")
_QUIET_PATHS = ("/health", "/health/ready")

_SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
}
# The API returns data and files, never pages that need to load anything.
_API_POLICY = "default-src 'none'; frame-ancestors 'none'"


class _BodyTooLarge(Exception):
    pass


class RequestMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request = Request(scope)
        given = request.headers.get("x-request-id", "")
        current = given if _REQUEST_ID.fullmatch(given) else uuid.uuid4().hex
        token = request_id.set(current)
        is_api = scope["path"].startswith(settings.API_V1_PREFIX)
        started = time.perf_counter()
        status: int | None = None
        received = 0

        async def limited_receive() -> Message:
            nonlocal received
            message = await receive()
            received += len(message.get("body", b""))
            if received > MAX_BODY_BYTES:
                raise _BodyTooLarge
            return message

        async def send_with_headers(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                headers = MutableHeaders(scope=message)
                headers["X-Request-ID"] = current
                for name, value in _SECURITY_HEADERS.items():
                    headers.setdefault(name, value)
                if is_api:
                    headers.setdefault("Content-Security-Policy", _API_POLICY)
                    # Personal data must not stay in shared or browser caches.
                    headers.setdefault("Cache-Control", "no-store")
                if settings.is_production:
                    headers.setdefault("Strict-Transport-Security", "max-age=63072000")
            await send(message)

        async def fail(code: int, detail: str) -> None:
            if status is None:
                response = JSONResponse({"detail": detail}, status_code=code)
                await response(scope, receive, send_with_headers)

        try:
            length = request.headers.get("content-length", "")
            if length.isdigit() and int(length) > MAX_BODY_BYTES:
                raise _BodyTooLarge
            await self.app(scope, limited_receive, send_with_headers)
        except _BodyTooLarge:
            await fail(413, "This is too large. Files can be up to 5 MB")
        except Exception:
            # Handled here, inside the CORS middleware, so that browsers may read it.
            logger.exception("Unhandled error in %s %s", request.method, scope["path"])
            await fail(500, "Internal server error")
        finally:
            if not scope["path"].endswith(_QUIET_PATHS):
                self._log(request, status, started)
            request_id.reset(token)

    @staticmethod
    def _log(request: Request, status: int | None, started: float) -> None:
        duration = round((time.perf_counter() - started) * 1000)
        path = request.scope["path"]
        logger.info(
            "%s %s %s %dms",
            request.method,
            path,
            status,
            duration,
            extra={
                "method": request.method,
                "path": path,
                "status": status,
                "duration_ms": duration,
                "client_ip": get_client_ip(request),
            },
        )
