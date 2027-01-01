"""Emails and notifications in the language of each person."""

import ast
import re
from datetime import UTC, datetime
from pathlib import Path

import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.models.user import User
from app.services import notification_service
from app.utils import applicants_xlsx, email_templates
from app.utils.translations import AMHARIC, interview_time
from tests.factories import API, apply, create_company, create_job, register

APP = Path(__file__).parent.parent / "app"
SOURCES = [
    APP / "utils" / "email_templates.py",
    APP / "utils" / "cv_pdf.py",
    APP / "utils" / "applicants_xlsx.py",
    APP / "services" / "notification_service.py",
    APP / "services" / "personal_data_service.py",
]


def _texts_in(path: Path) -> set[str]:
    """Every literal that is given to `t`, or to `notify` as title or body."""

    def literals(node: ast.AST | None) -> set[str]:
        if isinstance(node, ast.IfExp):
            return literals(node.body) | literals(node.orelse)
        is_text = isinstance(node, ast.Constant) and isinstance(node.value, str)
        return {node.value} if is_text else set()

    found: set[str] = set()
    for node in ast.walk(ast.parse(path.read_text())):
        if isinstance(node, ast.Assign) and getattr(node.targets[0], "id", "") == "body":
            found |= literals(node.value)
        if not isinstance(node, ast.Call):
            continue
        if getattr(node.func, "id", "") == "t" and len(node.args) > 1:
            found |= literals(node.args[1])
        if getattr(node.func, "attr", "") == "notify":
            for keyword in node.keywords:
                if keyword.arg in ("title", "body"):
                    found |= literals(keyword.value)
    return found


def test_every_text_has_an_amharic_one_and_none_is_left_over() -> None:
    used = set().union(*map(_texts_in, SOURCES), email_templates.STATUS_LABELS.values())
    for result in (
        *email_templates.VERIFICATION_RESULTS.values(), email_templates.VERIFICATION_REOPENED
    ):
        used |= set(result)
    used |= set(applicants_xlsx.STATUS_LABELS.values())
    # The body of the email layout is not a text.
    used.discard("")
    assert used == set(AMHARIC)


@pytest.mark.parametrize("english", AMHARIC)
def test_translations_keep_the_values_to_fill_in(english: str) -> None:
    names = r"{(\w+)}"
    assert set(re.findall(names, AMHARIC[english])) == set(re.findall(names, english))


@pytest.mark.parametrize(
    ("utc_hour", "expected"),
    [
        (6, "ሐሙስ 31 ዲሴምበር 2026, 09:30 (በኢትዮጵያ ሰዓት አቆጣጠር ከጠዋቱ 3:30)"),
        (9, "ሐሙስ 31 ዲሴምበር 2026, 12:30 (በኢትዮጵያ ሰዓት አቆጣጠር ከቀኑ 6:30)"),
        (3, "ሐሙስ 31 ዲሴምበር 2026, 06:30 (በኢትዮጵያ ሰዓት አቆጣጠር ከጠዋቱ 12:30)"),
        (22, "ዓርብ 1 ጃንዋሪ 2027, 01:30 (በኢትዮጵያ ሰዓት አቆጣጠር ከሌሊቱ 7:30)"),
    ],
)
def test_interview_time_also_on_the_ethiopian_clock(utc_hour: int, expected: str) -> None:
    moment = datetime(2026, 12, 31, utc_hour, 30, tzinfo=UTC)
    assert interview_time(moment, "am") == expected
    assert "Ethiopia" not in interview_time(moment, "en")


@pytest.fixture
def emails(monkeypatch) -> dict[str, list[tuple[str, str]]]:
    sent: dict[str, list[tuple[str, str]]] = {}

    async def send_email(*, to: str, subject: str, html: str) -> bool:
        sent.setdefault(to, []).append((subject, html))
        return True

    monkeypatch.setattr(notification_service.email_service, "send_email", send_email)
    return sent


async def test_each_person_is_told_in_their_own_language(client: AsyncClient, emails) -> None:
    employer = await register(client, "employer")
    seeker = await register(client, language="am", first_name="<b>ሣራ</b>")
    company = await create_company(client, employer, name="Abay")
    job = await create_job(client, employer, company["id"], title="Clerk {name}")
    response = await apply(client, seeker, job["id"])
    assert response.status_code == 201, response.text

    async def titles(account) -> list[str]:
        response = await client.get(f"{API}/notifications", headers=account.headers)
        return [f"{n['title']} | {n['body']}" for n in response.json()["items"]]

    assert "ማመልከቻዎ ተልኳል | በAbay ለClerk {name} ሥራ አመልክተዋል።" in await titles(seeker)
    assert "New applicant | <b>ሣራ</b> Kebede applied for Clerk {name}." in await titles(employer)
    subject, html = emails[seeker.email][-1]
    assert subject == "ማመልከቻዎ ደርሷል፦ Clerk {name}"
    assert 'lang="am"' in html and "&lt;b&gt;ሣራ" in html and "<b>ሣራ" not in html
    assert emails[employer.email][-1][0] == "New application: Clerk {name}"


async def test_the_language_can_be_changed(client: AsyncClient) -> None:
    account = await register(client)
    url = f"{API}/users/me"
    assert (await client.get(url, headers=account.headers)).json()["language"] == "en"

    changed = await client.patch(url, json={"language": "am"}, headers=account.headers)

    assert changed.json()["language"] == "am"
    assert changed.json()["first_name"] == "Abebe"
    for wrong in ("fr", None):
        response = await client.patch(url, json={"language": wrong}, headers=account.headers)
        assert response.status_code == 422
    async with AsyncSessionLocal() as session:
        user = await session.scalar(select(User).where(User.email == account.email))
        assert user is not None and user.language == "am"
