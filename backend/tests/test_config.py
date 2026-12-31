import pytest
from pydantic import ValidationError

from app.core.config import Settings, settings


def test_settings_loaded_from_environment() -> None:
    assert settings.APP_NAME == "JobFinder"
    assert settings.DATABASE_URL.startswith("postgresql+asyncpg://")
    assert settings.JWT_SECRET_KEY
    assert settings.JWT_ALGORITHM == "HS256"


def test_database_url_is_not_hardcoded_default() -> None:
    assert settings.DATABASE_URL is not None
    assert settings.JWT_SECRET_KEY not in ("", "change-me")


async def test_database_connectivity() -> None:
    from sqlalchemy import text

    from app.core.database import engine

    async with engine.connect() as conn:
        assert (await conn.execute(text("SELECT 1"))).scalar_one() == 1


def _settings(**overrides) -> Settings:
    values = {
        "APP_ENV": "production",
        "DEBUG": False,
        "SECRET_KEY": "s" * 40,
        "JWT_SECRET_KEY": "j" * 40,
        "DATABASE_URL": "postgresql+asyncpg://u:p@db/x",
        "CORS_ORIGINS": ["https://app.example.com"],
    }
    return Settings(_env_file=None, **{**values, **overrides})


def test_production_accepts_safe_configuration() -> None:
    assert _settings().is_production


@pytest.mark.parametrize(
    "override",
    [
        {"SECRET_KEY": "change-me"},
        {"JWT_SECRET_KEY": "too-short"},
        {"DEBUG": True},
        {"CORS_ORIGINS": ["*"]},
    ],
)
def test_production_refuses_unsafe_configuration(override: dict) -> None:
    with pytest.raises(ValidationError):
        _settings(**override)
