import pytest
from httpx import AsyncClient

from app.core.config import settings
from tests.factories import (
    API,
    clean_database,
    create_company,
    create_job,
    execute,
    image,
    register,
)


@pytest.fixture(autouse=True)
async def isolated(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))
    yield
    await clean_database()


async def test_employer_creates_and_edits_a_company(client: AsyncClient) -> None:
    employer = await register(client, "employer")
    company = await create_company(client, employer, name="Abay Trading PLC", website="abay.et")
    assert company["slug"] == "abay-trading-plc"
    assert company["website"] == "https://abay.et/"
    assert company["country"] == "Ethiopia"
    assert company["verification_status"] == "unverified"

    url = f"{API}/companies/me/{company['id']}"
    response = await client.patch(
        url, json={"industry": "Retail and Trade", "city": None}, headers=employer.headers
    )
    assert response.status_code == 200, response.text
    assert response.json()["industry"] == "Retail and Trade"
    assert response.json()["city"] is None
    assert response.json()["name"] == "Abay Trading PLC"

    logo = await client.put(f"{url}/logo", files={"file": image()}, headers=employer.headers)
    assert (await client.get(logo.json()["logo_url"])).status_code == 200


async def test_slugs_are_unique_and_survive_other_scripts(client: AsyncClient) -> None:
    one, two = await register(client, "employer"), await register(client, "employer")
    assert (await create_company(client, one, name="Selam Bakery"))["slug"] == "selam-bakery"
    assert (await create_company(client, two, name="Selam  Bakery!"))["slug"] == "selam-bakery-2"
    amharic = await create_company(client, one, name="ሰላም ዳቦ")
    assert amharic["slug"].startswith("company-")
    again = await client.post(
        f"{API}/companies", json={"name": "selam bakery"}, headers=one.headers
    )
    assert again.status_code == 409


@pytest.mark.parametrize(
    "invalid",
    [
        {"name": " "},
        {"name": "Ok", "website": "javascript:alert(1)"},
        {"name": "Ok", "is_verified": True},
        {"name": "Ok", "logo_url": "https://evil.example/logo.png"},
        {"name": "Ok", "company_size": "huge"},
    ],
)
async def test_invalid_companies_are_rejected(client: AsyncClient, invalid: dict) -> None:
    employer = await register(client, "employer")
    response = await client.post(f"{API}/companies", json=invalid, headers=employer.headers)
    assert response.status_code == 422


async def test_company_access_rules(client: AsyncClient) -> None:
    owner, rival = await register(client, "employer"), await register(client, "employer")
    seeker = await register(client)
    company = await create_company(client, owner)
    url = f"{API}/companies/me/{company['id']}"
    assert (await client.patch(url, json={"city": "Jimma"})).status_code == 401
    assert (
        await client.patch(url, json={"city": "Jimma"}, headers=seeker.headers)
    ).status_code == 403
    for method, path, kwargs in (
        ("GET", url, {}),
        ("PATCH", url, {"json": {"city": "Jimma"}}),
        ("PUT", f"{url}/logo", {"files": {"file": image()}}),
        ("POST", f"{url}/verification", {"json": {"registration_number": "AA/1/2"}}),
    ):
        response = await client.request(method, path, headers=rival.headers, **kwargs)
        assert response.status_code == 404, path
    assert (await client.get(f"{API}/companies/me/nope", headers=owner.headers)).status_code == 422


async def test_verification_lifecycle(client: AsyncClient) -> None:
    employer, admin = await register(client, "employer"), await register(client, "admin")
    company = await create_company(client, employer)
    url = f"{API}/companies/me/{company['id']}"
    response = await client.post(
        f"{url}/verification", json={"registration_number": "AA/12/345"}, headers=employer.headers
    )
    assert response.json()["verification_status"] == "pending"

    review = f"{API}/admin/companies/{company['id']}"
    detail = (await client.get(review, headers=admin.headers)).json()
    assert detail["registration_number"] == "AA/12/345"
    await client.patch(
        f"{review}/verify",
        json={"status": "rejected", "admin_notes": "Number not found"},
        headers=admin.headers,
    )
    own = (await client.get(url, headers=employer.headers)).json()
    assert own["verification_status"] == "rejected"
    assert own["verification_feedback"] == "Number not found"
    assert "admin_notes" not in own

    await client.patch(f"{review}/verify", json={"status": "approved"}, headers=admin.headers)
    assert (await client.get(url, headers=employer.headers)).json()["is_verified"] is True

    # A verified name cannot be swapped for another one.
    renamed = await client.patch(url, json={"name": "Famous Bank"}, headers=employer.headers)
    assert renamed.json()["is_verified"] is False
    assert renamed.json()["verification_status"] == "pending"


async def test_public_directory(client: AsyncClient) -> None:
    employer = await register(client, "employer")
    hiring = await create_company(client, employer, name="Hiring 100% PLC", industry="Education")
    await create_company(client, employer, name="Quiet PLC")
    await create_job(client, employer, hiring["id"])
    await create_job(client, employer, hiring["id"], publish=False)

    listed = (await client.get(f"{API}/companies")).json()
    assert [(c["name"], c["open_jobs"]) for c in listed["items"]] == [
        ("Hiring 100% PLC", 1),
        ("Quiet PLC", 0),
    ]
    assert not {"owner_id", "registration_number", "admin_notes"} & listed["items"][0].keys()
    found = (await client.get(f"{API}/companies", params={"q": "%"})).json()
    assert found["total"] == 1, "a percent sign is text, not a wildcard"
    assert (await client.get(f"{API}/companies/{hiring['slug']}")).json()["open_jobs"] == 1

    await execute("UPDATE companies SET is_active = false WHERE id = :id", id=hiring["id"])
    assert (await client.get(f"{API}/companies/{hiring['slug']}")).status_code == 404
    blocked = await client.patch(
        f"{API}/companies/me/{hiring['id']}", json={"city": "Jimma"}, headers=employer.headers
    )
    assert blocked.status_code == 403


async def test_reference_data(client: AsyncClient) -> None:
    body = (await client.get(f"{API}/meta/reference")).json()
    assert "Addis Ababa" in {region["name"] for region in body["regions"]}
    assert body["currency"] == "ETB"
