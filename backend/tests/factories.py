"""Shared steps for tests, always through the public API."""

import uuid
import zipfile
from io import BytesIO

from httpx import AsyncClient
from PIL import Image
from sqlalchemy import text

from app.core.config import settings
from app.core.database import AsyncSessionLocal

API = settings.API_V1_PREFIX
PASSWORD = "securepassword123"
PDF = b"%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF"


def docx() -> bytes:
    buffer = BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("word/document.xml", "<document/>")
    return buffer.getvalue()


def image(fmt: str = "PNG", size: tuple[int, int] = (800, 400), **save_options) -> bytes:
    buffer = BytesIO()
    Image.new("RGB", size, "teal").save(buffer, format=fmt, **save_options)
    return buffer.getvalue()


class Account:
    """A registered user: the email and headers for signed-in requests."""

    def __init__(self, email: str, token: str) -> None:
        self.email = email
        self.headers = {"Authorization": f"Bearer {token}"}


async def register(client: AsyncClient, role: str = "job_seeker", **overrides) -> Account:
    payload = {
        "email": f"{uuid.uuid4().hex[:12]}@example.com",
        "first_name": "Abebe",
        "last_name": "Kebede",
        "password": PASSWORD,
        "role": "job_seeker" if role == "admin" else role,
        **overrides,
    }
    response = await client.post(f"{API}/auth/register", json=payload)
    assert response.status_code == 201, response.text
    if role == "admin":
        await execute("UPDATE users SET role = 'admin' WHERE email = :e", e=payload["email"])
    return Account(payload["email"], response.json()["access_token"])


async def create_company(client: AsyncClient, employer: Account, **overrides) -> dict:
    payload = {"name": f"Company {uuid.uuid4().hex[:8]}", "city": "Adama", **overrides}
    response = await client.post(f"{API}/companies", json=payload, headers=employer.headers)
    assert response.status_code == 201, response.text
    return response.json()


async def create_job(
    client: AsyncClient, employer: Account, company_id: str, *, publish: bool = True, **overrides
) -> dict:
    payload = {
        "company_id": company_id,
        "title": "Accountant",
        "description": "Keep the books of a growing company.",
        "employment_type": "full-time",
        **overrides,
    }
    response = await client.post(f"{API}/jobs", json=payload, headers=employer.headers)
    assert response.status_code == 201, response.text
    job = response.json()
    if publish:
        response = await client.patch(f"{API}/jobs/{job['id']}/publish", headers=employer.headers)
        assert response.status_code == 200, response.text
        job = response.json()
    return job


async def upload_cv(
    client: AsyncClient, seeker: Account, name: str = "My CV.pdf", contents: bytes = PDF
) -> dict:
    response = await client.post(
        f"{API}/profiles/me/resumes", files={"file": (name, contents)}, headers=seeker.headers
    )
    assert response.status_code == 201, response.text
    return response.json()


async def apply(client: AsyncClient, seeker: Account, job_id: str, **data):
    return await client.post(
        f"{API}/applications",
        data={"job_id": job_id, **data},
        files={"resume": ("cv.pdf", PDF)},
        headers=seeker.headers,
    )


async def execute(statement: str, **params) -> None:
    async with AsyncSessionLocal() as db:
        await db.execute(text(statement), params)
        await db.commit()


async def clean_database() -> None:
    await execute("DELETE FROM users")
