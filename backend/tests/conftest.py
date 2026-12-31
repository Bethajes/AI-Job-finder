"""Shared fixtures.

The suite empties tables between tests, so it must never touch a real
database. Before the application is imported we point it at a dedicated
``*_test`` database (one per pytest-xdist worker), create that database if
needed, and migrate it with Alembic, which also exercises every migration.

Override the server with ``TEST_DATABASE_URL``; the database name gets the
``_test`` suffix regardless.
"""

import asyncio
import os
import tempfile
from collections.abc import AsyncGenerator
from pathlib import Path

import asyncpg
import pytest
from sqlalchemy.engine import make_url

_worker = os.environ.get("PYTEST_XDIST_WORKER", "")
_base = make_url(
    os.environ.get("TEST_DATABASE_URL")
    or os.environ.get("DATABASE_URL")
    or "postgresql+asyncpg://postgres:postgres@localhost:5432/jobfinder"
)
_name = (_base.database or "jobfinder").removesuffix("_test")
_url = _base.set(database=f"{_name}{'_' + _worker if _worker else ''}_test")

os.environ.update(
    APP_ENV="test",
    DEBUG="false",
    DATABASE_URL=_url.render_as_string(hide_password=False),
    SECRET_KEY="test-secret-key-that-is-long-enough-0123456789",
    JWT_SECRET_KEY="test-jwt-secret-key-that-is-long-enough-0123456789",
    RESEND_API_KEY="",
    EMAIL_FROM="no-reply@example.com",
    CLOUDINARY_CLOUD_NAME="",
    CLOUDINARY_API_KEY="",
    CLOUDINARY_API_SECRET="",
    FIREBASE_CREDENTIALS_PATH="",
    SENTRY_DSN="",
    ENABLE_RATE_LIMIT="false",
    # Nothing listens here: tests must not depend on (or pollute) a cache.
    REDIS_URL="redis://127.0.0.1:1/0",
    UPLOAD_DIR=tempfile.mkdtemp(prefix="jobfinder-uploads-"),
    BCRYPT_ROUNDS="4",
)

from httpx import ASGITransport, AsyncClient  # noqa: E402


async def _recreate_database() -> None:
    connection = await asyncpg.connect(
        user=_url.username,
        password=_url.password,
        host=_url.host,
        port=_url.port or 5432,
        database="postgres",
    )
    try:
        await connection.execute(f'DROP DATABASE IF EXISTS "{_url.database}" WITH (FORCE)')
        await connection.execute(f'CREATE DATABASE "{_url.database}"')
    finally:
        await connection.close()


def pytest_sessionstart(session: pytest.Session) -> None:
    # The xdist controller only schedules; the workers own the databases.
    if hasattr(session.config, "workerinput") or not session.config.getoption(
        "numprocesses", default=None
    ):
        from alembic.config import Config

        from alembic import command

        asyncio.run(_recreate_database())
        config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
        command.upgrade(config, "head")


@pytest.fixture
async def client() -> AsyncGenerator[AsyncClient, None]:
    from app.main import app

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        yield c
