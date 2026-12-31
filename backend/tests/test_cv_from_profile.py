"""The CV that is made from a profile."""

import re

import pytest
from fontTools.ttLib import TTFont
from httpx import AsyncClient

from app.core.config import settings
from app.data.reference import LANGUAGES
from app.utils.cv_pdf import FONTS, CvContent, _clean, _language, _month, build_cv
from app.utils.translations import AMHARIC_LANGUAGES
from tests.factories import (
    API,
    Account,
    clean_database,
    create_company,
    create_job,
    register,
    upload_cv,
)

RESUMES = f"{API}/profiles/me/resumes"
PROFILE = {
    "title": "Accountant",
    "city": "Adama",
    "skills": ["Excel"],
    "work_experience": [
        {"job_title": "Clerk", "company": "Abay Trading", "start_date": "2020-09"}
    ],
}


@pytest.fixture(autouse=True)
async def isolated(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))
    yield
    await clean_database()


async def fill_in(client: AsyncClient, seeker: Account, **changes: object) -> None:
    response = await client.put(
        f"{API}/profiles/me/job-seeker", json=PROFILE | changes, headers=seeker.headers
    )
    assert response.status_code == 200, response.text


async def make(client: AsyncClient, seeker: Account):
    return await client.post(f"{RESUMES}/from-profile", headers=seeker.headers)


def pages(pdf: bytes) -> int:
    return len(re.findall(rb"/Type /Page\b", pdf))


async def test_a_person_without_a_file_gets_a_cv(client: AsyncClient) -> None:
    seeker = await register(client)
    empty = await make(client, seeker)
    assert empty.status_code == 400
    assert "to your profile first" in empty.json()["detail"]

    await fill_in(client, seeker)
    response = await make(client, seeker)
    assert response.status_code == 201, response.text
    resume = response.json()
    assert resume["made_from_profile"] and resume["is_default"]
    assert resume["file_name"].startswith("CV ") and resume["file_name"].endswith(".pdf")
    file = await client.get(f"{RESUMES}/{resume['id']}/file", headers=seeker.headers)
    assert file.headers["content-type"] == "application/pdf"
    assert file.content.startswith(b"%PDF-")

    employer = await register(client, role="employer")
    assert (await make(client, employer)).status_code == 403


async def test_a_new_one_replaces_the_old_and_employers_keep_theirs(client: AsyncClient) -> None:
    employer = await register(client, role="employer")
    company = await create_company(client, employer)
    job = await create_job(client, employer, company["id"])
    seeker = await register(client)
    await fill_in(client, seeker)
    first = (await make(client, seeker)).json()
    sent = await client.post(
        f"{API}/applications",
        data={"job_id": job["id"], "resume_id": first["id"]},
        headers=seeker.headers,
    )
    assert sent.status_code == 201, sent.text
    address = f"{API}/applications/{sent.json()['id']}/resume"
    before = (await client.get(address, headers=employer.headers)).content

    # Someone who prefers another file keeps that choice.
    for number in range(4):
        await upload_cv(client, seeker, f"{number}.pdf")
    await fill_in(client, seeker, title="Head of finance", bio="Ten years with numbers.")
    second = await make(client, seeker)
    assert second.status_code == 201, "five CVs are the limit, but this one replaces another"
    assert second.json()["is_default"], "it takes over from the one it replaces"
    listed = (await client.get(RESUMES, headers=seeker.headers)).json()
    assert len(listed) == 5
    assert [cv["id"] for cv in listed if cv["made_from_profile"]] == [second.json()["id"]]

    received = await client.get(address, headers=employer.headers)
    assert received.status_code == 200
    assert received.content == before

    await client.post(f"{RESUMES}/{listed[1]['id']}/default", headers=seeker.headers)
    third = (await make(client, seeker)).json()
    assert third["is_default"] is False


def test_long_and_unusual_profiles_still_fit() -> None:
    job = {
        "job_title": "W" * 150,
        "company": "Abay 🎉",
        "start_date": "2015-01",
        "end_date": "2020-12",
        "description": "Kept the books.\n" * 60,
    }
    pdf = build_cv(
        CvContent(
            name="ሣራ Tesfaye",
            contact=["0911000000", "x" * 200 + "@example.com"],
            title="T" * 200,
            work_experience=[job] * 10,
            # As old profiles have them.
            education=[{}, {"degree": None, "institution": "AAU", "end_year": "2019"}],
            languages=[{"name": "Amharic"}],
        )
    )
    assert pages(pdf) > 5
    assert _clean("Abay 🎉\x00") == "Abay"


def test_headings_follow_the_language_of_the_profile() -> None:
    assert _language(CvContent(name="ሣራ", contact=[], title="Accountant")) == "en"
    assert _language(CvContent(name="Sara", contact=[], bio="በሂሳብ ሥራ አምስት ዓመት፣ Excel")) == "am"
    assert _month("2020-09", "en") == "Sep 2020"
    assert _month("2020-09", "am") == "ሴፕቴምበር 2020"
    assert _month("since 2019", "en") == "since 2019"


def test_every_language_of_the_list_has_an_amharic_name() -> None:
    assert set(AMHARIC_LANGUAGES) == set(LANGUAGES)


def test_the_font_draws_both_alphabets() -> None:
    for weight in ("Regular", "Bold"):
        with TTFont(FONTS / f"NotoSansEthiopic-{weight}.ttf") as font:
            assert {ord(letter) for letter in "Az09é·–•@ሀፐ፣።"} <= set(font.getBestCmap())
