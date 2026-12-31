"""Profile validation, photos and CV management."""

from io import BytesIO
from pathlib import Path

import pytest
from httpx import AsyncClient
from PIL import Image

from app.core.config import settings
from tests.factories import (
    API,
    PASSWORD,
    PDF,
    apply,
    clean_database,
    create_company,
    create_job,
    docx,
    image,
    register,
    upload_cv,
)

PROFILE = f"{API}/profiles/me/job-seeker"
RESUMES = f"{API}/profiles/me/resumes"


@pytest.fixture(autouse=True)
async def isolated(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))
    yield
    await clean_database()


def stored_files() -> list[Path]:
    return [path for path in Path(settings.UPLOAD_DIR).rglob("*") if path.is_file()]


# ── Profile ─────────────────────────────────────────────────────────


async def test_structured_profile_round_trip(client: AsyncClient) -> None:
    seeker = await register(client)
    profile = {
        "title": "Accountant",
        "skills": ["Excel", "excel", " Peachtree "],
        "languages": [{"name": "Amharic", "proficiency": "native"}],
        "education": [{"institution": "Addis Ababa University", "degree": "BA", "end_year": 2020}],
        "work_experience": [
            {"job_title": "Clerk", "company": "Abay Trading", "start_date": "2020-09"}
        ],
    }
    response = await client.put(PROFILE, json=profile, headers=seeker.headers)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["skills"] == ["Excel", "Peachtree"]
    assert body["languages"] == profile["languages"]
    assert body["work_experience"][0]["end_date"] is None

    cleared = await client.put(PROFILE, json={"title": None}, headers=seeker.headers)
    assert cleared.json()["title"] is None
    assert cleared.json()["skills"] == ["Excel", "Peachtree"]
    assert cleared.json()["profile_completeness"] == body["profile_completeness"] - 15


@pytest.mark.parametrize(
    "invalid",
    [
        {"profile_picture_url": "https://evil.example/x.png"},
        {"resume_url": "javascript:alert(1)"},
        {"education": [{"institution": "AAU"}]},
        {"education": [{"institution": "A", "degree": "B", "start_year": 2020, "end_year": 2010}]},
        {
            "work_experience": [
                {"job_title": "A", "company": "B", "start_date": "2020-05", "end_date": "2019-01"}
            ]
        },
        {"languages": [{"name": "Amharic", "proficiency": "perfect"}]},
    ],
)
async def test_invalid_profiles_are_rejected(client: AsyncClient, invalid: dict) -> None:
    seeker = await register(client)
    response = await client.put(PROFILE, json=invalid, headers=seeker.headers)
    assert response.status_code == 422


async def test_completeness_reaches_100(client: AsyncClient) -> None:
    seeker = await register(client)
    response = await client.get(f"{PROFILE}/completeness", headers=seeker.headers)
    assert response.json()["completeness"] == 0
    await client.put(
        PROFILE,
        json={
            "title": "Nurse",
            "bio": "Ten years in public hospitals.",
            "skills": ["Triage"],
            "experience_years": 0,
            "city": "Hawassa",
            "languages": [{"name": "Sidaamu Afoo", "proficiency": "native"}],
            "education": [{"institution": "Hawassa University", "degree": "BSc"}],
            "work_experience": [{"job_title": "N", "company": "H", "start_date": "2015-01"}],
        },
        headers=seeker.headers,
    )
    response = await client.get(f"{PROFILE}/completeness", headers=seeker.headers)
    assert response.json()["missing_fields"] == ["profile_picture_url", "resume"]
    await upload_cv(client, seeker)
    await client.post(f"{PROFILE}/photo", files={"file": image()}, headers=seeker.headers)
    profile = await client.get(PROFILE, headers=seeker.headers)
    assert profile.json()["profile_completeness"] == 100


# ── Photo ───────────────────────────────────────────────────────────


async def test_photo_is_shrunk_and_loses_its_metadata(client: AsyncClient) -> None:
    seeker = await register(client)
    exif = Image.Exif()
    exif[0x010F] = "SecretCamera"
    upload = image("JPEG", (2000, 1000), exif=exif)
    response = await client.post(
        f"{PROFILE}/photo", files={"file": ("me.jpg", upload)}, headers=seeker.headers
    )
    assert response.status_code == 201, response.text
    served = await client.get(response.json()["url"])
    assert served.headers["content-type"] == "image/webp"
    assert b"SecretCamera" not in served.content
    assert Image.open(BytesIO(served.content)).size == (512, 256)

    await client.post(f"{PROFILE}/photo", files={"file": image()}, headers=seeker.headers)
    assert len(stored_files()) == 1, "the previous photo is deleted"
    assert (await client.delete(f"{PROFILE}/photo", headers=seeker.headers)).status_code == 204
    assert stored_files() == []


@pytest.mark.parametrize("contents", [b"", b"<svg onload='alert(1)'/>", b"\x89PNG broken", PDF])
async def test_photo_must_be_a_real_image(client: AsyncClient, contents: bytes) -> None:
    seeker = await register(client)
    response = await client.post(
        f"{PROFILE}/photo",
        files={"file": ("me.png", contents, "image/png")},
        headers=seeker.headers,
    )
    assert response.status_code == 400
    assert stored_files() == []


@pytest.mark.parametrize("path", ["profiles/%2e%2e%2f%2e%2e%2fsecret.webp", "..%2fprivate/x.webp"])
async def test_image_route_cannot_leave_its_folder(client: AsyncClient, path: str) -> None:
    (Path(settings.UPLOAD_DIR) / "secret.webp").write_bytes(b"secret")
    response = await client.get(f"{API}/files/images/{path}")
    assert response.status_code in (404, 503)
    assert b"secret" not in response.content


# ── CVs ─────────────────────────────────────────────────────────────


async def test_cv_management(client: AsyncClient) -> None:
    seeker = await register(client)
    first = await upload_cv(client, seeker, "../../Abebe's CV.PDF")
    second = await upload_cv(client, seeker, "cv.docx", docx())
    assert first["is_default"] and not second["is_default"]
    assert first["file_name"] == "Abebes CV.pdf"

    download = await client.get(f"{RESUMES}/{first['id']}/file", headers=seeker.headers)
    assert download.content == PDF
    assert download.headers["content-disposition"].startswith("attachment")
    assert download.headers["x-content-type-options"] == "nosniff"

    await client.post(f"{RESUMES}/{second['id']}/default", headers=seeker.headers)
    listed = (await client.get(RESUMES, headers=seeker.headers)).json()
    assert [(cv["id"], cv["is_default"]) for cv in listed] == [
        (second["id"], True),
        (first["id"], False),
    ]
    assert (
        await client.delete(f"{RESUMES}/{second['id']}", headers=seeker.headers)
    ).status_code == 204
    listed = (await client.get(RESUMES, headers=seeker.headers)).json()
    assert [(cv["id"], cv["is_default"]) for cv in listed] == [(first["id"], True)]
    assert len(stored_files()) == 1


@pytest.mark.parametrize("contents", [b"MZ\x90 program", b"PK\x03\x04 not a zip", b"", b"text"])
async def test_cv_type_is_checked_by_content(client: AsyncClient, contents: bytes) -> None:
    seeker = await register(client)
    response = await client.post(
        RESUMES,
        files={"file": ("cv.pdf", contents, "application/pdf")},
        headers=seeker.headers,
    )
    assert response.status_code == 400


async def test_cv_limit(client: AsyncClient) -> None:
    seeker = await register(client)
    for _ in range(5):
        await upload_cv(client, seeker)
    response = await client.post(RESUMES, files={"file": PDF}, headers=seeker.headers)
    assert response.status_code == 400


async def test_cvs_are_private(client: AsyncClient) -> None:
    owner, stranger = await register(client), await register(client)
    employer = await register(client, "employer")
    cv = await upload_cv(client, owner)
    url = f"{RESUMES}/{cv['id']}/file"
    assert (await client.get(url)).status_code == 401
    assert (await client.get(url, headers=stranger.headers)).status_code == 404
    assert (await client.get(url, headers=employer.headers)).status_code == 403
    assert (await client.delete(f"{RESUMES}/{cv['id']}", headers=stranger.headers)).status_code == 404


async def test_only_the_applicant_and_the_employer_can_download_a_sent_cv(
    client: AsyncClient,
) -> None:
    seeker, stranger = await register(client), await register(client)
    employer, rival = await register(client, "employer"), await register(client, "employer")
    company = await create_company(client, employer)
    await create_company(client, rival)
    job = await create_job(client, employer, company["id"])
    cv = await upload_cv(client, seeker)
    response = await client.post(
        f"{API}/applications",
        data={"job_id": job["id"], "resume_id": cv["id"]},
        headers=seeker.headers,
    )
    assert response.status_code == 201, response.text
    application = response.json()
    assert application["resume_file_name"] == "My CV.pdf"
    url = f"{API}/applications/{application['id']}/resume"

    assert (await client.get(url)).status_code == 401
    for outsider in (stranger, rival):
        assert (await client.get(url, headers=outsider.headers)).status_code == 404

    # Removing the CV from the profile does not take it away from the employer.
    await client.delete(f"{RESUMES}/{cv['id']}", headers=seeker.headers)
    assert (await client.get(RESUMES, headers=seeker.headers)).json() == []
    for allowed in (seeker, employer):
        download = await client.get(url, headers=allowed.headers)
        assert download.status_code == 200
        assert download.content == PDF

    # Withdrawing does.
    await client.patch(f"{API}/applications/{application['id']}/withdraw", headers=seeker.headers)
    assert (await client.get(url, headers=employer.headers)).status_code == 403


async def test_apply_needs_a_cv_of_ones_own(client: AsyncClient) -> None:
    seeker, other = await register(client), await register(client)
    employer = await register(client, "employer")
    company = await create_company(client, employer)
    job = await create_job(client, employer, company["id"])
    data = {"job_id": job["id"]}
    without = await client.post(f"{API}/applications", data=data, headers=seeker.headers)
    assert without.status_code == 400
    foreign = await upload_cv(client, other)
    stolen = await client.post(
        f"{API}/applications", data={**data, "resume_id": foreign["id"]}, headers=seeker.headers
    )
    assert stolen.status_code == 404
    await upload_cv(client, seeker)
    default = await client.post(f"{API}/applications", data=data, headers=seeker.headers)
    assert default.status_code == 201


async def test_old_applications_keep_their_cv(client: AsyncClient) -> None:
    from tests.factories import execute

    seeker, employer = await register(client), await register(client, "employer")
    company = await create_company(client, employer)
    job = await create_job(client, employer, company["id"])
    application = (await apply(client, seeker, job["id"])).json()
    old = Path(settings.UPLOAD_DIR) / "resumes" / "someone" / "file.pdf"
    old.parent.mkdir(parents=True)
    old.write_bytes(b"%PDF-old")
    url = f"{API}/applications/{application['id']}/resume"
    await execute(
        "UPDATE applications SET resume_id = NULL, resume_url = '/uploads/resumes/someone/file.pdf'"
    )
    assert (await client.get(url, headers=employer.headers)).content == b"%PDF-old"
    await execute("UPDATE applications SET resume_url = '/uploads/resumes/../../../etc/x.pdf'")
    assert (await client.get(url, headers=employer.headers)).status_code == 404


async def test_deleting_the_account_deletes_its_files(client: AsyncClient) -> None:
    seeker = await register(client)
    await upload_cv(client, seeker)
    await client.post(f"{PROFILE}/photo", files={"file": image()}, headers=seeker.headers)
    assert len(stored_files()) == 2
    response = await client.request(
        "DELETE", f"{API}/users/me", json={"password": PASSWORD}, headers=seeker.headers
    )
    assert response.status_code == 204
    assert stored_files() == []
