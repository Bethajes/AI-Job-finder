"""The list of applicants as an Excel file."""

import json
from io import BytesIO

import pytest
from httpx import AsyncClient
from openpyxl import load_workbook

from app.core.config import settings
from tests.factories import API, Account, apply, create_company, create_job, register

URL = f"{API}/applications/company/export"


@pytest.fixture(autouse=True)
def uploads(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))


async def rows(client: AsyncClient, employer: Account, **filters: str) -> list[dict]:
    response = await client.get(URL, params=filters, headers=employer.headers)
    assert response.status_code == 200, response.text
    assert "applicants.xlsx" in response.headers["content-disposition"]
    header, *lines = load_workbook(BytesIO(response.content)).active.iter_rows()
    return [
        {name.value: cell for name, cell in zip(header, line, strict=True)} for line in lines
    ]


async def test_the_file_has_the_filtered_list(client: AsyncClient):
    employer = await register(client, "employer")
    company = await create_company(client, employer)
    job = await create_job(client, employer, company["id"], questions=["When?"])
    other = await create_job(client, employer, company["id"], title="Driver")
    formula = "=HYPERLINK(1)"
    seeker = await register(client, first_name=formula, phone="+251911234567")
    answer = json.dumps([{"question": "When?", "answer": "Soon"}])
    application = (await apply(client, seeker, job["id"], answers=answer)).json()
    assert (await apply(client, await register(client), other["id"])).status_code == 201
    await client.patch(
        f"{API}/applications/{application['id']}/notes",
        json={"employer_notes": "Call back"},
        headers=employer.headers,
    )

    assert len(await rows(client, employer)) == 2
    assert await rows(client, employer, status="rejected") == []
    (row,) = await rows(client, employer, job_id=job["id"])
    # A text, which a spreadsheet does not run.
    assert (row["Name"].value, row["Name"].data_type) == (f"{formula} Kebede", "s")
    assert (row["Phone"].value, row["Phone"].data_type) == ("+251911234567", "s")
    assert row["Applied on"].is_date
    assert row["Status"].value == "New"
    assert row["Answers"].value == "When? Soon"
    assert row["Your notes"].value == "Call back"


async def test_only_own_applicants_and_in_their_language(client: AsyncClient):
    employer, seeker = await register(client, "employer"), await register(client)
    company = await create_company(client, employer)
    job = await create_job(client, employer, company["id"])
    assert (await apply(client, seeker, job["id"])).status_code == 201
    assert await rows(client, await register(client, "employer")) == []
    assert (await client.get(URL, headers=seeker.headers)).status_code == 403
    assert (await client.get(URL)).status_code == 401

    await client.patch(f"{API}/users/me", json={"language": "am"}, headers=employer.headers)
    (row,) = await rows(client, employer)
    assert row["ስም"].value == "Abebe Kebede"
    assert row["ሁኔታ"].value == "አዲስ"
