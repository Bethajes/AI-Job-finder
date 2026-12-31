"""Several people working for one company."""

import uuid

import pytest
from httpx import AsyncClient

from tests.factories import API, Account, apply, create_company, create_job, execute, register


@pytest.fixture
def outbox(monkeypatch) -> list[dict]:
    sent: list[dict] = []

    async def capture(**message) -> bool:
        sent.append(message)
        return True

    monkeypatch.setattr("app.services.notification_service.email_service.send_email", capture)
    return sent


async def _confirmed(client: AsyncClient, **overrides) -> Account:
    account = await register(client, "employer", **overrides)
    await execute("UPDATE users SET is_verified = true WHERE email = :e", e=account.email)
    return account


async def _invite(client: AsyncClient, owner: Account, company_id: str, email: str):
    return await client.post(
        f"{API}/companies/me/{company_id}/invitations", json={"email": email}, headers=owner.headers
    )


async def _received(client: AsyncClient, account: Account) -> list[dict]:
    response = await client.get(f"{API}/companies/invitations", headers=account.headers)
    assert response.status_code == 200, response.text
    return response.json()


async def _join(client: AsyncClient, owner: Account, company_id: str) -> Account:
    member = await _confirmed(client, first_name="Hana")
    assert (await _invite(client, owner, company_id, member.email)).status_code == 201
    [invitation] = await _received(client, member)
    response = await client.post(
        f"{API}/companies/invitations/{invitation['id']}/accept", headers=member.headers
    )
    assert response.status_code == 204, response.text
    return member


async def _team(client: AsyncClient, account: Account, company_id: str) -> dict:
    response = await client.get(
        f"{API}/companies/me/{company_id}/team", headers=account.headers
    )
    assert response.status_code == 200, response.text
    return response.json()


async def test_a_member_does_the_work_of_the_company(client: AsyncClient) -> None:
    owner = await register(client, "employer")
    company = await create_company(client, owner)
    job = await create_job(client, owner, company["id"])
    member = await _join(client, owner, company["id"])

    mine = (await client.get(f"{API}/companies/me", headers=member.headers)).json()
    assert [item["id"] for item in mine] == [company["id"]]
    # Jobs that the owner wrote, and new ones.
    response = await client.put(
        f"{API}/jobs/{job['id']}", json={"title": "Head accountant"}, headers=member.headers
    )
    assert response.status_code == 200, response.text
    own = await create_job(client, member, company["id"], publish=False)
    assert (await client.get(f"{API}/jobs/{own['id']}", headers=owner.headers)).status_code == 200
    jobs = (await client.get(f"{API}/jobs/mine", headers=member.headers)).json()
    assert jobs["total"] == 2

    seeker = await register(client)
    application = (await apply(client, seeker, job["id"])).json()
    received = await client.get(f"{API}/applications/company", headers=member.headers)
    assert received.json()["total"] == 1
    response = await client.patch(
        f"{API}/applications/{application['id']}/status",
        json={"status": "viewed"},
        headers=member.headers,
    )
    assert response.status_code == 200, response.text
    statistics = await client.get(
        f"{API}/applications/company/statistics", headers=member.headers
    )
    assert statistics.json()["total_applications"] == 1


async def test_everyone_hears_about_applicants(client: AsyncClient, outbox: list[dict]) -> None:
    owner = await register(client, "employer")
    company = await create_company(client, owner)
    job = await create_job(client, owner, company["id"])
    member = await _join(client, owner, company["id"])
    outbox.clear()
    seeker = await register(client)
    await apply(client, seeker, job["id"])
    assert sorted(message["to"] for message in outbox) == sorted(
        [owner.email, member.email, seeker.email]
    )
    for account in (owner, member):
        listed = (await client.get(f"{API}/notifications", headers=account.headers)).json()
        assert listed["items"][0]["type"] == "new_application"


async def test_the_team_and_verification_stay_with_the_owner(client: AsyncClient) -> None:
    owner = await _confirmed(client)
    company = await create_company(client, owner)
    member = await _join(client, owner, company["id"])
    other = await _join(client, owner, company["id"])
    await _invite(client, owner, company["id"], "waiting@example.com")
    team = await _team(client, owner, company["id"])
    assert team["owner"]["email"] == owner.email
    assert [person["email"] for person in team["members"]] == [member.email, other.email]
    [invitation] = team["invitations"]

    mine = f"{API}/companies/me/{company['id']}"
    as_member = await _team(client, member, company["id"])
    assert as_member["invitations"] == []
    refused = [
        await _invite(client, member, company["id"], "friend@example.com"),
        await client.delete(f"{mine}/invitations/{invitation['id']}", headers=member.headers),
        await client.delete(f"{mine}/members/{team['members'][1]['id']}", headers=member.headers),
        await client.post(
            f"{mine}/verification", json={"registration_number": "AA/123"}, headers=member.headers
        ),
    ]
    assert [response.status_code for response in refused] == [403] * 4

    stranger = await register(client, "employer")
    for path in ("/team", ""):
        assert (await client.get(mine + path, headers=stranger.headers)).status_code == 404
    assert (await _invite(client, stranger, company["id"], "x@example.com")).status_code == 404


async def test_leaving_and_being_removed_end_the_access(client: AsyncClient) -> None:
    owner = await register(client, "employer")
    company = await create_company(client, owner)
    job = await create_job(client, owner, company["id"])
    leaver = await _join(client, owner, company["id"])
    removed = await _join(client, owner, company["id"])
    team = await _team(client, owner, company["id"])
    ids = {person["email"]: person["id"] for person in team["members"]}
    for account, by in ((leaver, leaver), (removed, owner)):
        url = f"{API}/companies/me/{company['id']}/members/{ids[account.email]}"
        assert (await client.delete(url, headers=by.headers)).status_code == 204
        response = await client.put(
            f"{API}/jobs/{job['id']}", json={"title": "Changed"}, headers=account.headers
        )
        assert response.status_code == 403
        assert (await client.get(f"{API}/jobs/mine", headers=account.headers)).json()["total"] == 0
    url = f"{API}/companies/me/{company['id']}/members/{team['owner']['id']}"
    assert (await client.delete(url, headers=owner.headers)).status_code == 404


async def test_an_invitation_needs_the_confirmed_address(client: AsyncClient) -> None:
    owner = await register(client, "employer")
    company = await create_company(client, owner)
    impostor = await register(client, "employer", email="hana@example.com")
    invited = await _invite(client, owner, company["id"], "Hana@Example.com")
    accept = f"{API}/companies/invitations/{invited.json()['id']}/accept"
    assert await _received(client, impostor) == []
    assert (await client.post(accept, headers=impostor.headers)).status_code == 404
    other = await _confirmed(client)
    assert (await client.post(accept, headers=other.headers)).status_code == 404

    await execute("UPDATE users SET is_verified = true WHERE email = 'hana@example.com'")
    assert len(await _received(client, impostor)) == 1
    await execute("UPDATE company_invitations SET expires_at = now() - interval '1 minute'")
    assert await _received(client, impostor) == []
    assert (await client.post(accept, headers=impostor.headers)).status_code == 404
    # Inviting again renews the same invitation.
    renewed = await _invite(client, owner, company["id"], "hana@example.com")
    assert renewed.json()["id"] == invited.json()["id"]
    assert (await client.post(accept, headers=impostor.headers)).status_code == 204
    again = await _invite(client, owner, company["id"], "hana@example.com")
    assert again.status_code == 409


async def test_declining_and_cancelling(client: AsyncClient) -> None:
    owner = await register(client, "employer")
    company = await create_company(client, owner)
    invited = await _confirmed(client)
    first = (await _invite(client, owner, company["id"], invited.email)).json()
    decline = f"{API}/companies/invitations/{first['id']}/decline"
    assert (await client.post(decline, headers=invited.headers)).status_code == 204
    assert (await _team(client, owner, company["id"]))["members"] == []
    second = (await _invite(client, owner, company["id"], invited.email)).json()
    response = await client.delete(
        f"{API}/companies/me/{company['id']}/invitations/{second['id']}", headers=owner.headers
    )
    assert response.status_code == 204
    assert await _received(client, invited) == []


async def test_inviting_says_nothing_about_accounts(
    client: AsyncClient, outbox: list[dict]
) -> None:
    owner = await register(client, "employer")
    company = await create_company(client, owner, name="Abay <Trading>")
    known = await register(client, "employer")
    outbox.clear()
    answers = [
        await _invite(client, owner, company["id"], email)
        for email in (known.email, f"{uuid.uuid4().hex}@example.com")
    ]
    assert [answer.status_code for answer in answers] == [201, 201]
    assert answers[0].json().keys() == answers[1].json().keys()
    assert [message["to"] for message in outbox] == [a.json()["email"] for a in answers]
    assert "Abay &lt;Trading&gt;" in outbox[0]["html"]
    assert (await _invite(client, owner, company["id"], "not an address")).status_code == 422


async def test_a_team_has_a_limit(client: AsyncClient, monkeypatch) -> None:
    monkeypatch.setattr("app.services.team_service.MAX_TEAM_SIZE", 2)
    owner = await register(client, "employer")
    company = await create_company(client, owner)
    codes = [
        (await _invite(client, owner, company["id"], email)).status_code
        for email in ("a@example.com", "a@example.com", "b@example.com")
    ]
    assert codes == [201, 201, 400]


async def test_jobs_stay_when_their_author_deletes_the_account(client: AsyncClient) -> None:
    owner = await register(client, "employer")
    company = await create_company(client, owner)
    member = await _join(client, owner, company["id"])
    job = await create_job(client, member, company["id"])
    await execute("DELETE FROM users WHERE email = :e", e=member.email)
    response = await client.get(f"{API}/jobs/{job['id']}")
    assert response.status_code == 200, response.text
    assert response.json()["posted_by_id"] is None
    assert (await _team(client, owner, company["id"]))["members"] == []


async def test_suspended_companies_cannot_invite(client: AsyncClient) -> None:
    owner = await register(client, "employer")
    company = await create_company(client, owner)
    invited = await _confirmed(client)
    await _invite(client, owner, company["id"], invited.email)
    await execute("UPDATE companies SET is_active = false")
    assert await _received(client, invited) == []
    assert (await _invite(client, owner, company["id"], "b@example.com")).status_code == 403
