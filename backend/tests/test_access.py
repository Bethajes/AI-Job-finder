"""Every endpoint, called by people who should not get in.

New endpoints are covered as soon as they exist.
"""

import re
import uuid

from httpx import AsyncClient

from app.main import app
from tests.factories import register

PUBLIC = {
    ("POST", "/auth/register"),
    ("POST", "/auth/login"),
    ("POST", "/auth/refresh"),
    ("POST", "/auth/verify-email"),
    ("POST", "/auth/forgot-password"),
    ("POST", "/auth/reset-password"),
    ("GET", "/companies"),
    ("GET", "/companies/{slug}"),
    ("GET", "/jobs"),
    ("GET", "/jobs/search"),
    ("GET", "/jobs/{job_id}"),
    ("GET", "/files/images/{folder}/{name}"),
    ("GET", "/meta/reference"),
    ("GET", "/meta/about"),
    ("GET", "/health"),
    ("GET", "/health/ready"),
}
EMPLOYER_ONLY = ("/companies/me", "/companies/invitations", "/jobs/mine", "/applications/company")


def _endpoints() -> list[tuple[str, str]]:
    return [
        (method.upper(), path.removeprefix("/api/v1"))
        for path, operations in app.openapi()["paths"].items()
        for method in operations
    ]


async def _status(client: AsyncClient, method: str, path: str, headers: dict) -> int:
    url = "/api/v1" + re.sub(r"{\w+}", str(uuid.uuid4()), path)
    return (await client.request(method, url, headers=headers)).status_code


async def test_only_the_listed_endpoints_work_without_a_token(client: AsyncClient) -> None:
    open_to_all = {
        endpoint for endpoint in _endpoints() if await _status(client, *endpoint, {}) != 401
    }
    assert open_to_all == PUBLIC


async def test_admin_endpoints_refuse_everyone_else(client: AsyncClient) -> None:
    admin_endpoints = [e for e in _endpoints() if e[1].startswith("/admin")]
    assert len(admin_endpoints) > 20
    for role in ("job_seeker", "employer"):
        account = await register(client, role)
        for endpoint in admin_endpoints:
            assert await _status(client, *endpoint, account.headers) == 403, (role, endpoint)


async def test_job_seekers_and_employers_stay_on_their_side(client: AsyncClient) -> None:
    seeker, employer = await register(client), await register(client, "employer")
    for endpoint in _endpoints():
        if endpoint[1].startswith(EMPLOYER_ONLY):
            assert await _status(client, *endpoint, seeker.headers) == 403, endpoint
        if endpoint[1].startswith(("/profiles", "/jobs/recommended")):
            assert await _status(client, *endpoint, employer.headers) == 403, endpoint
