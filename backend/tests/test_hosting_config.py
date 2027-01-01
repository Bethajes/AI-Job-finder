"""Settings as hosting providers hand them over."""

import pytest
from starlette.requests import Request

from app.core.client_ip import get_client_ip
from app.core.config import Settings, settings


def _settings(**values) -> Settings:
    base = {"SECRET_KEY": "s" * 32, "JWT_SECRET_KEY": "j" * 32, "DATABASE_URL": "postgresql://u:p@h/d"}
    return Settings(_env_file=None, **(base | values))


@pytest.mark.parametrize(
    ("given", "used"),
    [
        ("postgres://u:p%40ss@h:5432/d", "postgresql+asyncpg://u:p%40ss@h:5432/d"),
        (
            "postgresql://u:p@h/d?sslmode=require&channel_binding=require",
            "postgresql+asyncpg://u:p@h/d?ssl=require",
        ),
        ("postgresql+asyncpg://u:p@h/d", "postgresql+asyncpg://u:p@h/d"),
    ],
)
def test_addresses_of_managed_databases_work(given: str, used: str) -> None:
    assert _settings(DATABASE_URL=given).DATABASE_URL == used


def test_missing_accounts_are_named() -> None:
    names = [line.split(":")[0] for line in _settings(RESEND_API_KEY="key").missing_services]
    assert names == [
        "CLOUDINARY_*",
        "FIREBASE_CREDENTIALS_JSON",
        "CLIENT_IP_HEADER",
        "TERMS_*, PRIVACY_URL",
        "SUPPORT_EMAIL",
    ]


def test_the_host_can_name_the_header_with_the_address(monkeypatch) -> None:
    monkeypatch.setattr(settings, "CLIENT_IP_HEADER", "cf-connecting-ip")
    headers = [(b"x-forwarded-for", b"1.1.1.1"), (b"cf-connecting-ip", b"196.188.1.2")]
    scope = {"type": "http", "headers": headers, "client": ("10.0.0.9", 1)}
    assert get_client_ip(Request(scope)) == "196.188.1.2"
    assert get_client_ip(Request(scope | {"headers": headers[:1]})) == "10.0.0.9"
