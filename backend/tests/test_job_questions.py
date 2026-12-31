"""Questions that an employer asks everyone who applies."""

import json

import pytest
from httpx import AsyncClient

from app.core.config import settings
from tests.factories import API, apply, create_company, create_job, register

QUESTIONS = ["When can you start?", "Do you have a driving licence?"]


@pytest.fixture(autouse=True)
def uploads(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))


def answers(*pairs: tuple[str, str]) -> str:
    return json.dumps([{"question": question, "answer": answer} for question, answer in pairs])


async def test_answers_are_kept_with_their_questions(client: AsyncClient):
    employer, seeker = await register(client, "employer"), await register(client)
    company = await create_company(client, employer)
    job = await create_job(
        client, employer, company["id"], questions=[f" {QUESTIONS[0]} ", QUESTIONS[1], QUESTIONS[1]]
    )
    assert job["questions"] == QUESTIONS

    response = await apply(client, seeker, job["id"])
    assert (response.status_code, response.json()["detail"]) == (
        400, "Answer the questions of the employer"
    )
    # In another order; the employer reads them in the order of the job.
    given = answers((QUESTIONS[1], " Yes "), (QUESTIONS[0], "On Monday"))
    response = await apply(client, seeker, job["id"], answers=given)
    assert response.status_code == 201, response.text
    expected = [
        {"question": QUESTIONS[0], "answer": "On Monday"},
        {"question": QUESTIONS[1], "answer": "Yes"},
    ]

    response = await client.put(
        f"{API}/jobs/{job['id']}", json={"questions": ["Something new?"]}, headers=employer.headers
    )
    assert response.status_code == 200, response.text
    assert response.json()["questions"] == ["Something new?"]
    url = f"{API}/applications/{(await _only(client, seeker))['id']}"
    for account in (employer, seeker):
        assert (await client.get(url, headers=account.headers)).json()["answers"] == expected

    # Someone who still had the old questions on the screen.
    late = await register(client)
    response = await apply(client, late, job["id"], answers=given)
    assert response.status_code == 409
    assert response.json()["detail"] == "The employer changed the questions. Look at them again."


async def _only(client: AsyncClient, seeker) -> dict:
    response = await client.get(f"{API}/applications/me", headers=seeker.headers)
    (application,) = response.json()["items"]
    return application


@pytest.mark.parametrize(
    "given",
    ["no json", "{}", answers((QUESTIONS[0], "  ")), answers((QUESTIONS[0], "x" * 1001))],
)
async def test_answers_that_are_refused(client: AsyncClient, given: str):
    employer, seeker = await register(client, "employer"), await register(client)
    company = await create_company(client, employer)
    job = await create_job(client, employer, company["id"], questions=QUESTIONS[:1])
    assert (await apply(client, seeker, job["id"], answers=given)).status_code == 422


@pytest.mark.parametrize("questions", [["x" * 201], [""], [f"{n}?" for n in range(6)]])
async def test_questions_that_are_refused(client: AsyncClient, questions: list[str]):
    employer = await register(client, "employer")
    company = await create_company(client, employer)
    response = await client.post(
        f"{API}/jobs",
        json={
            "company_id": company["id"],
            "title": "Accountant",
            "description": "Keep the books of a growing company.",
            "employment_type": "full-time",
            "questions": questions,
        },
        headers=employer.headers,
    )
    assert response.status_code == 422
