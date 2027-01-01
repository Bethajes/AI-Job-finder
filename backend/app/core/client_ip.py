"""Client address of a request, resistant to forged forwarding headers."""

from fastapi import Request

from app.core.config import settings


def get_client_ip(request: Request) -> str | None:
    """Return the address of the caller.

    ``X-Forwarded-For`` is written by the client first and appended to by each
    proxy, so only the last ``TRUSTED_PROXY_COUNT`` entries can be believed.

    ``CLIENT_IP_HEADER`` names a header that the host itself sets instead.
    """
    if settings.CLIENT_IP_HEADER:
        address = request.headers.get(settings.CLIENT_IP_HEADER, "").strip()
        if address:
            return address[:45]
    hops = settings.TRUSTED_PROXY_COUNT
    if hops > 0:
        chain = [part.strip() for part in request.headers.get("x-forwarded-for", "").split(",")]
        chain = [part for part in chain if part]
        if len(chain) >= hops:
            return chain[-hops][:45]
    return request.client.host if request.client else None
