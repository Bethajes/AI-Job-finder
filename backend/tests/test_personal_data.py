"""Downloading everything that is kept about oneself."""

import io
import json
import zipfile

import pytest
from httpx import AsyncClient

from app.core.config import settings
from app.core.database import Base
from tests.factories import (
    API,
    PDF,
    Account,
    apply,
    clean_database,
    create_company,
    create_job,
    register,
    upload_cv,
)

# Where a table of `PersonalDataRepository` ends up in the file.
INCLUDED = {
    "auth_sessions", "companies", "device_tokens", "job_seeker_profiles", "notifications",
    "resumes", "saved_searches", "company_follows", "company_members", "jobs", "applications",
    "job_reports", "saved_jobs", "application_messages", "message_reports",
    "message_blocks",
}
# The audit log belongs to the operation of the platform, and administrators are its staff.
LEFT_OUT = {"admin_logs"}


@pytest.fixture(autouse=True)
async def isolated(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))
    yield
    await clean_database()


async def my_data(client: AsyncClient, account: Account) -> tuple[dict, dict[str, bytes], str]:
    response = await client.get(f"{API}/users/me/data", headers=account.headers)
    assert response.status_code == 200, response.text
    assert response.headers["cache-control"] == "private, no-store"
    with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
        files = {name: archive.read(name) for name in archive.namelist()}
    text = files.pop("my-data.json").decode()
    return json.loads(text), files, text


def test_every_table_about_a_user_was_thought_of():
    found = {
        table.name
        for table in Base.metadata.sorted_tables
        for key in table.foreign_keys
        if key.column.table.name == "users"
    }
    assert found == INCLUDED | LEFT_OUT


async def test_a_job_seeker_gets_their_data_and_nothing_of_others(client: AsyncClient):
    employer = await register(client, "employer")
    seeker, other = await register(client), await register(client)
    company = await create_company(client, employer)
    job = await create_job(client, employer, company["id"])
    await client.put(
        f"{API}/profiles/me/job-seeker", json={"bio": "ሒሳብ እወዳለሁ"}, headers=seeker.headers
    )
    await upload_cv(client, seeker, "My CV.pdf")
    application = (await apply(client, seeker, job["id"], cover_letter="Hire me")).json()
    others = (await apply(client, other, job["id"], cover_letter="Somebody else")).json()
    await client.patch(
        f"{API}/applications/{application['id']}/notes",
        json={"employer_notes": "Secret opinion"},
        headers=employer.headers,
    )
    for account, id_, body in (
        (employer, application["id"], "Can you come?"),
        (seeker, application["id"], "Yes"),
        (employer, others["id"], "Not for you"),
    ):
        response = await client.post(
            f"{API}/applications/{id_}/messages", json={"body": body}, headers=account.headers
        )
        assert response.status_code == 201, response.text
    await client.post(f"{API}/saved-jobs/{job['id']}", headers=seeker.headers)

    data, files, text = await my_data(client, seeker)

    assert data["account"]["email"] == seeker.email
    assert "ሒሳብ እወዳለሁ" in text
    assert [item["cover_letter"] for item in data["applications"]] == ["Hire me"]
    assert [(m["sent_by_me"], m["text"]) for m in data["messages"]] == [
        (False, "Can you come?"),
        (True, "Yes"),
    ]
    assert data["saved_jobs"][0]["company"] == company["name"]
    assert len(data["sign_ins"]) >= 1
    # The CV of the profile, and the one that was sent.
    assert files == {"cvs/1 My CV.pdf": PDF, "cvs/2 cv.pdf": PDF}
    assert {cv["file"] for cv in data["cvs"]} == set(files)
    for secret in ("Secret opinion", "Somebody else", "Not for you", "$2b$", "hashed", other.email):
        assert secret not in text


async def test_an_employer_does_not_get_the_data_of_applicants(client: AsyncClient):
    employer, seeker = await register(client, "employer"), await register(client)
    company = await create_company(client, employer)
    job = await create_job(client, employer, company["id"])
    application = (await apply(client, seeker, job["id"], cover_letter="Private letter")).json()
    for account, body in ((seeker, "From the applicant"), (employer, "From me")):
        await client.post(
            f"{API}/applications/{application['id']}/messages",
            json={"body": body},
            headers=account.headers,
        )

    data, files, text = await my_data(client, employer)

    assert data["profile"] is None and files == {}
    assert data["own_companies"][0]["name"] == company["name"]
    assert [item["job"] for item in data["jobs_written"]] == [job["title"]]
    assert [message["text"] for message in data["messages"]] == ["From me"]
    for private in ("Private letter", "From the applicant", seeker.email):
        assert private not in text
