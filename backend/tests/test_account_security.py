"""Role escalation, session revocation, password reset and account changes."""

import re
import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy import text

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.utils.phone import normalize_phone

API = settings.API_V1_PREFIX
PASSWORD = "securepassword123"


@pytest.fixture(autouse=True)
async def clean_users():
    yield
    async with AsyncSessionLocal() as db:
        await db.execute(text("DELETE FROM users"))
        await db.commit()


@pytest.fixture
def outbox(monkeypatch) -> list[dict]:
    """Capture emails instead of logging them."""
    from app.services.email_service import EmailService

    sent: list[dict] = []

    async def capture(self, **message) -> bool:
        sent.append(message)
        return True

    monkeypatch.setattr(EmailService, "send_email", capture)
    monkeypatch.setattr(EmailService, "send_private_email", capture)
    return sent


def _payload(**overrides) -> dict:
    return {
        "email": f"{uuid.uuid4().hex[:10]}@example.com",
        "first_name": "Abebe",
        "last_name": "Kebede",
        "password": PASSWORD,
        **overrides,
    }


async def _register(client: AsyncClient, **overrides) -> tuple[dict, dict]:
    payload = _payload(**overrides)
    response = await client.post(f"{API}/auth/register", json=payload)
    assert response.status_code == 201, response.text
    return payload, response.json()


def _auth(tokens: dict) -> dict:
    return {"Authorization": f"Bearer {tokens['access_token']}"}


async def _login(client: AsyncClient, email: str, password: str = PASSWORD):
    return await client.post(f"{API}/auth/login", json={"email": email, "password": password})


async def _refresh(client: AsyncClient, tokens: dict):
    return await client.post(
        f"{API}/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
    )


async def _me(client: AsyncClient, tokens: dict) -> int:
    return (await client.get(f"{API}/auth/me", headers=_auth(tokens))).status_code


# ── Registration ────────────────────────────────────────────────────


async def test_nobody_can_register_as_admin(client: AsyncClient) -> None:
    response = await client.post(f"{API}/auth/register", json=_payload(role="admin"))
    assert response.status_code == 422


async def test_email_is_case_insensitive(client: AsyncClient) -> None:
    await _register(client, email="Mixed.Case@Example.com")
    duplicate = await client.post(
        f"{API}/auth/register", json=_payload(email="mixed.case@example.com")
    )
    assert duplicate.status_code == 409
    assert (await _login(client, "MIXED.CASE@example.com")).status_code == 200


async def test_duplicate_phone_is_a_conflict_in_any_format(client: AsyncClient) -> None:
    await _register(client, phone="0911 23 45 67")
    response = await client.post(f"{API}/auth/register", json=_payload(phone="+251911234567"))
    assert response.status_code == 409
    assert "phone" in response.json()["detail"].lower()


async def test_validation_errors_do_not_echo_the_password(client: AsyncClient) -> None:
    response = await client.post(f"{API}/auth/register", json=_payload(password="hunter2"))
    assert response.status_code == 422
    assert "hunter2" not in response.text


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("0911234567", "+251911234567"),
        ("911234567", "+251911234567"),
        ("0711 234 567", "+251711234567"),
        ("251911234567", "+251911234567"),
        ("+251-911-234-567", "+251911234567"),
        ("00251911234567", "+251911234567"),
        ("+44 7911 123456", "+447911123456"),
        ("  ", None),
        (None, None),
    ],
)
def test_phone_normalization(raw: str | None, expected: str | None) -> None:
    assert normalize_phone(raw) == expected


@pytest.mark.parametrize("raw", ["12345", "+251 811 234 567", "abc", "+2519112345678"])
def test_invalid_phone_is_rejected(raw: str) -> None:
    with pytest.raises(ValueError):
        normalize_phone(raw)


# ── Sessions ────────────────────────────────────────────────────────


async def test_logout_ends_the_session_immediately(client: AsyncClient) -> None:
    _, tokens = await _register(client)
    assert (await client.post(f"{API}/auth/logout", headers=_auth(tokens))).status_code == 204
    assert await _me(client, tokens) == 401
    assert (await _refresh(client, tokens)).status_code == 401


async def test_logout_leaves_other_devices_signed_in(client: AsyncClient) -> None:
    user, phone = await _register(client)
    laptop = (await _login(client, user["email"])).json()
    await client.post(f"{API}/auth/logout", headers=_auth(phone))
    assert await _me(client, laptop) == 200

    await client.post(f"{API}/auth/logout-all", headers=_auth(laptop))
    assert await _me(client, laptop) == 401


async def test_refresh_rotates_and_tolerates_a_lost_response(client: AsyncClient) -> None:
    _, first = await _register(client)
    second = (await _refresh(client, first)).json()
    assert second["refresh_token"] != first["refresh_token"]
    # Same old token moments later: another tab, or the response got lost.
    retry = await _refresh(client, first)
    assert retry.status_code == 200
    assert (await _refresh(client, retry.json())).status_code == 200


async def test_reusing_an_old_refresh_token_ends_the_session(client: AsyncClient) -> None:
    _, stolen = await _register(client)
    current = (await _refresh(client, stolen)).json()
    async with AsyncSessionLocal() as db:
        await db.execute(text("UPDATE auth_sessions SET rotated_at = now() - interval '5 minutes'"))
        await db.commit()

    assert (await _refresh(client, stolen)).status_code == 401
    assert (await _refresh(client, current)).status_code == 401
    assert await _me(client, current) == 401


async def test_deactivated_user_loses_access(client: AsyncClient) -> None:
    _, tokens = await _register(client)
    async with AsyncSessionLocal() as db:
        await db.execute(text("UPDATE users SET is_active = false"))
        await db.commit()
    assert await _me(client, tokens) == 401
    assert (await _refresh(client, tokens)).status_code == 401


# ── Passwords ───────────────────────────────────────────────────────


async def test_password_reset_flow(client: AsyncClient, outbox: list[dict]) -> None:
    user, tokens = await _register(client)
    outbox.clear()
    response = await client.post(f"{API}/auth/forgot-password", json={"email": user["email"]})
    assert response.status_code == 200
    assert outbox[0]["to"] == user["email"]
    link = re.search(r'href="([^"]+)"', outbox[0]["html"]).group(1)
    assert link.startswith(f"{settings.WEB_APP_URL}/reset-password?token=")
    body = {"token": link.split("token=")[1], "new_password": "a-brand-new-password"}

    assert (await client.post(f"{API}/auth/reset-password", json=body)).status_code == 200
    assert await _me(client, tokens) == 401
    assert (await _login(client, user["email"])).status_code == 401
    assert (await _login(client, user["email"], "a-brand-new-password")).status_code == 200
    # The link works once.
    assert (await client.post(f"{API}/auth/reset-password", json=body)).status_code == 400


async def test_forgot_password_does_not_reveal_accounts(
    client: AsyncClient, outbox: list[dict]
) -> None:
    user, _ = await _register(client)
    known = await client.post(f"{API}/auth/forgot-password", json={"email": user["email"]})
    outbox.clear()
    unknown = await client.post(f"{API}/auth/forgot-password", json={"email": "x@example.com"})
    assert (known.status_code, known.json()) == (unknown.status_code, unknown.json())
    assert outbox == []


async def test_reset_rejects_other_token_types(client: AsyncClient) -> None:
    _, tokens = await _register(client)
    response = await client.post(
        f"{API}/auth/reset-password",
        json={"token": tokens["access_token"], "new_password": "a-brand-new-password"},
    )
    assert response.status_code == 400


async def test_change_password_signs_out_other_devices(client: AsyncClient) -> None:
    user, phone = await _register(client)
    laptop = (await _login(client, user["email"])).json()
    url = f"{API}/users/me/change-password"

    wrong = {"current_password": "nope", "new_password": "a-brand-new-password"}
    assert (await client.post(url, json=wrong, headers=_auth(laptop))).status_code == 400

    body = {"current_password": PASSWORD, "new_password": "a-brand-new-password"}
    assert (await client.post(url, json=body, headers=_auth(laptop))).status_code == 200
    assert await _me(client, laptop) == 200
    assert await _me(client, phone) == 401


# ── Account ─────────────────────────────────────────────────────────


async def test_update_account(client: AsyncClient) -> None:
    _, tokens = await _register(client)
    response = await client.patch(
        f"{API}/users/me", json={"first_name": " Almaz ", "phone": "0911000000"}, headers=_auth(tokens)
    )
    assert response.status_code == 200
    assert response.json()["first_name"] == "Almaz"
    assert response.json()["last_name"] == "Kebede"
    assert response.json()["phone"] == "+251911000000"


@pytest.mark.parametrize("field", ["role", "is_active", "is_verified", "email"])
async def test_users_cannot_change_protected_fields(client: AsyncClient, field: str) -> None:
    _, tokens = await _register(client)
    response = await client.patch(f"{API}/users/me", json={field: "admin"}, headers=_auth(tokens))
    assert response.status_code == 422


async def test_delete_account(client: AsyncClient) -> None:
    user, tokens = await _register(client)
    url = f"{API}/users/me"
    wrong = await client.request("DELETE", url, json={"password": "no"}, headers=_auth(tokens))
    assert wrong.status_code == 400
    done = await client.request("DELETE", url, json={"password": PASSWORD}, headers=_auth(tokens))
    assert done.status_code == 204
    assert await _me(client, tokens) == 401
    assert (await _login(client, user["email"])).status_code == 401


# ── Email content ───────────────────────────────────────────────────


async def test_names_cannot_inject_markup_into_email(
    client: AsyncClient, outbox: list[dict]
) -> None:
    await _register(client, first_name='<a href="https://evil.test">Click</a>')
    assert "https://evil.test\">" not in outbox[0]["html"]
    assert "&lt;a href" in outbox[0]["html"]


# ── Administrators ──────────────────────────────────────────────────


async def test_only_super_admins_can_manage_admins(client: AsyncClient, monkeypatch) -> None:
    boss, boss_tokens = await _register(client)
    _, target_tokens = await _register(client)
    async with AsyncSessionLocal() as db:
        await db.execute(
            text("UPDATE users SET role = 'admin' WHERE email = :email"), {"email": boss["email"]}
        )
        await db.commit()
    target_id = (await client.get(f"{API}/auth/me", headers=_auth(target_tokens))).json()["id"]
    url = f"{API}/admin/users/{target_id}"

    monkeypatch.setattr(settings, "SUPER_ADMIN_EMAILS", [])
    promote = await client.patch(url, json={"role": "admin"}, headers=_auth(boss_tokens))
    assert promote.status_code == 403
    erase = await client.delete(url, params={"hard": True}, headers=_auth(boss_tokens))
    assert erase.status_code == 403

    monkeypatch.setattr(settings, "SUPER_ADMIN_EMAILS", [boss["email"]])
    promote = await client.patch(url, json={"role": "admin"}, headers=_auth(boss_tokens))
    assert promote.status_code == 200


# ── Client address ──────────────────────────────────────────────────


@pytest.mark.parametrize(("hops", "expected"), [(0, "10.0.0.9"), (1, "3.3.3.3"), (2, "2.2.2.2")])
def test_forwarded_header_is_only_trusted_from_proxies(monkeypatch, hops: int, expected: str) -> None:
    from starlette.requests import Request

    from app.core.client_ip import get_client_ip

    monkeypatch.setattr(settings, "TRUSTED_PROXY_COUNT", hops)
    request = Request(
        {
            "type": "http",
            "headers": [(b"x-forwarded-for", b"1.1.1.1, 2.2.2.2, 3.3.3.3")],
            "client": ("10.0.0.9", 1),
        }
    )
    assert get_client_ip(request) == expected
