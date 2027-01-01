"""What app stores ask for: accepted terms, and a filter for texts that others read."""

import pytest
from httpx import AsyncClient
from pydantic import ValidationError

from app.core.config import Settings, settings
from app.utils.insults import refuse_insults
from tests.factories import API, PASSWORD, apply, create_company, create_job, register
from tests.test_personal_data import my_data

TERMS = {
    "TERMS_URL": "https://example.com/terms",
    "PRIVACY_URL": "https://example.com/privacy",
    "TERMS_VERSION": "2027-02-01",
}


@pytest.fixture
def terms(monkeypatch):
    for name, value in TERMS.items():
        monkeypatch.setattr(settings, name, value)


async def test_without_terms_nobody_is_asked(client: AsyncClient):
    about = (await client.get(f"{API}/meta/about")).json()
    assert about == {"terms_url": None, "privacy_url": None, "support_email": None}
    account = await register(client)
    data = (await client.get(f"{API}/users/me", headers=account.headers)).json()
    assert "terms_version" not in data


async def test_people_must_accept_the_terms(client: AsyncClient, terms):
    about = (await client.get(f"{API}/meta/about")).json()
    assert about["terms_url"] == TERMS["TERMS_URL"]
    person = {
        "email": "terms@example.com",
        "first_name": "Sara",
        "last_name": "Tesfaye",
        "password": PASSWORD,
    }
    for answer in ({}, {"accepts_terms": False}):
        response = await client.post(f"{API}/auth/register", json=person | answer)
        assert response.status_code == 400
        assert response.json()["detail"] == "Accept the terms and the privacy policy first"
    account = await register(client, accepts_terms=True)
    kept = (await my_data(client, account))[0]["account"]
    assert kept["terms_version"] == "2027-02-01"
    assert kept["terms_accepted_at"]


@pytest.mark.parametrize(
    "values",
    [
        {"TERMS_URL": "https://example.com/terms"},
        TERMS | {"PRIVACY_URL": ""},
        TERMS | {"TERMS_URL": "javascript:alert(1)"},
    ],
)
def test_half_configured_terms_are_refused(values: dict):
    base = {"SECRET_KEY": "s", "JWT_SECRET_KEY": "j", "DATABASE_URL": "postgresql://u:p@h/d"}
    with pytest.raises(ValidationError):
        Settings(_env_file=None, **base, **values)


@pytest.mark.parametrize(
    "text", ["You BITCH", "motherfucker!", "ｆｕｃｋ off", "no-whores", "ቃል2 ነው"]
)
def test_plain_insults_are_found(text: str, monkeypatch):
    monkeypatch.setattr(settings, "BLOCKED_WORDS", ["ቃል*", " ", "*"])
    with pytest.raises(ValueError, match="insulting"):
        refuse_insults(text)


@pytest.mark.parametrize(
    "text",
    ["Sex: female or male", "Security escort", "Scunthorpe branch", "ሒሳብ ሠራተኛ", "", None, ["Excel"]],
)
def test_ordinary_words_are_left_alone(text):
    assert refuse_insults(text) == text


async def test_texts_for_others_are_filtered(client: AsyncClient):
    employer, seeker = await register(client, "employer"), await register(client)
    company = await create_company(client, employer)
    job = await create_job(client, employer, company["id"])
    application = (await apply(client, seeker, job["id"])).json()
    bad = "You bitch"
    for method, path, body, who in (
        ("POST", f"/applications/{application['id']}/messages", {"body": bad}, seeker),
        ("PUT", f"/jobs/{job['id']}", {"requirements": ["Excel", bad]}, employer),
        ("PUT", f"/jobs/{job['id']}", {"questions": [bad]}, employer),
        ("POST", "/companies", {"name": bad}, employer),
        ("PATCH", f"/companies/me/{company['id']}", {"description": bad}, employer),
    ):
        response = await client.request(method, API + path, json=body, headers=who.headers)
        assert response.status_code == 422, (path, response.text)
        assert "insulting" in response.json()["detail"][0]["msg"]
