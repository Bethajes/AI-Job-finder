"""What the API does around every request: headers, sizes, errors and logs."""

import json
import logging

import pytest

from app.core import rate_limit
from app.core.config import settings
from app.core.logs import JsonFormatter
from app.core.middleware import MAX_BODY_BYTES

ORIGIN = {"Origin": "http://localhost:3000"}


async def test_responses_carry_security_headers(client):
    response = await client.get("/api/v1/jobs/search")
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["content-security-policy"].startswith("default-src 'none'")
    assert response.headers["cache-control"] == "no-store"
    assert "strict-transport-security" not in response.headers


async def test_an_endpoint_may_allow_caching(client):
    response = await client.get("/api/v1/meta/reference", headers={"Accept-Encoding": "gzip"})
    assert "public" in response.headers["cache-control"]
    assert response.headers["content-encoding"] == "gzip"


async def test_request_ids_are_kept_only_when_harmless(client):
    async def answered(given: str) -> str:
        response = await client.get("/api/v1/health", headers={"X-Request-ID": given})
        return response.headers["x-request-id"]

    assert await answered("abc-123") == "abc-123"
    assert len(await answered('x" injected="1')) == 32


async def test_large_bodies_are_refused_before_they_are_read(client):
    response = await client.post(
        "/api/v1/auth/login", content=b"x" * (MAX_BODY_BYTES + 1), headers=ORIGIN
    )
    assert response.status_code == 413
    assert response.headers["access-control-allow-origin"] == ORIGIN["Origin"]


async def test_unexpected_errors_say_nothing_and_reach_browsers(client, monkeypatch, caplog):
    async def broken(*args, **kwargs):
        raise RuntimeError("connection to 10.0.0.5 failed")

    monkeypatch.setattr("app.services.auth_service.AuthService.login", broken)
    response = await client.post(
        "/api/v1/auth/login",
        json={"email": "sara@example.com", "password": "hunter2-hunter2"},
        headers=ORIGIN,
    )
    assert response.status_code == 500
    assert response.json() == {"detail": "Internal server error"}
    # Without this header the browser would report a network failure.
    assert response.headers["access-control-allow-origin"] == ORIGIN["Origin"]
    assert "connection to 10.0.0.5 failed" in caplog.text
    assert "hunter2" not in caplog.text


async def test_the_access_log_has_no_query(client, caplog):
    with caplog.at_level(logging.INFO, logger="app.access"):
        await client.get("/api/v1/jobs/search", params={"q": "private words"})
    record = next(r for r in caplog.records if r.name == "app.access")
    entry = json.loads(JsonFormatter().format(record))
    assert entry["path"] == "/api/v1/jobs/search"
    assert entry["status"] == 200
    assert "private" not in json.dumps(entry)


@pytest.fixture
def limited(monkeypatch):
    rate_limit._memory_windows.clear()
    monkeypatch.setattr(settings, "ENABLE_RATE_LIMIT", True)
    monkeypatch.setattr(settings, "LOGIN_RATE_LIMIT_REQUESTS", 3)
    monkeypatch.setattr(rate_limit, "_redis", lambda: None)
    yield
    rate_limit._memory_windows.clear()


async def test_guessing_one_password_is_slowed_down_for_that_account_only(client, limited):
    async def attempt(email: str) -> int:
        body = {"email": email, "password": "wrong-password"}
        return (await client.post("/api/v1/auth/login", json=body)).status_code

    assert [await attempt("Sara@example.com") for _ in range(4)] == [401, 401, 401, 429]
    assert await attempt("dawit@example.com") == 401
