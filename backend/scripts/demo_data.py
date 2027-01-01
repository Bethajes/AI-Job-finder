#!/usr/bin/env python
"""Fill a test copy of JobFinder with invented companies, jobs and one job seeker.

For trying the apps, and for the pictures of the app stores:

    python scripts/demo_data.py                 # texts in English
    python scripts/demo_data.py --language am   # texts in Amharic

It asks for the password of the accounts. Scripts can set DEMO_PASSWORD instead.
Running it again replaces what it made before, and nothing else.

Never run it on the real service: people would apply for jobs that do not exist.
"""

import argparse
import asyncio
import getpass
import os
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core.enums import ApplicationStatus
from app.core.security import get_password_hash
from app.models.application import Application, ApplicationStatusChange
from app.models.application_message import ApplicationMessage
from app.models.company import Company
from app.models.company_follow import CompanyFollow
from app.models.job import Job
from app.models.saved_job import SavedJob
from app.models.saved_search import SavedSearch
from app.models.user import User, UserRole
from app.schemas.company import CompanyCreate
from app.schemas.job import JobCreate
from app.schemas.profile import JobSeekerProfileUpdate
from app.services.auth_service import delete_user_with_files
from app.services.company_service import slugify
from app.services.profile_service import ProfileService, company_completeness
from app.services.resume_service import ResumeService

# Reserved for examples (RFC 2606), so no email can reach a person.
DOMAIN = "@demo.example.com"
SEEKER = f"sara{DOMAIN}"

Text = dict[str, str]

# The companies are invented. Each has one person, who signs in on the employer dashboard.
COMPANIES: list[dict] = [
    {
        "key": "market",
        "name": {"en": "Zenbil Market", "am": "ዘንቢል ማርኬት"},
        "description": {
            "en": "A chain of neighbourhood shops for food and household goods.",
            "am": "የምግብና የቤት ዕቃዎችን የሚሸጡ የሰፈር ሱቆች ያሉት ድርጅት።",
        },
        "industry": "Retail and Trade",
        "city": "Addis Ababa",
        "company_size": "51-200",
    },
    {
        "key": "software",
        "name": {"en": "Kokeb Software", "am": "ኮከብ ሶፍትዌር"},
        "description": {
            "en": "We build apps for shops, schools and clinics.",
            "am": "ለሱቆች፣ ለትምህርት ቤቶችና ለክሊኒኮች መተግበሪያዎችን እንሠራለን።",
        },
        "industry": "Information Technology",
        "city": "Addis Ababa",
        "company_size": "11-50",
    },
    {
        "key": "logistics",
        "name": {"en": "Meda Logistics", "am": "ሜዳ ሎጂስቲክስ"},
        "description": {
            "en": "We move goods between Addis Ababa, Adama and Dire Dawa.",
            "am": "በአዲስ አበባ፣ በአዳማና በድሬዳዋ መካከል ዕቃዎችን እናጓጉዛለን።",
        },
        "industry": "Transport and Logistics",
        "city": "Adama",
        "company_size": "51-200",
    },
    {
        "key": "clinic",
        "name": {"en": "Tirita Clinic", "am": "ትርታ ክሊኒክ"},
        "description": {
            "en": "A clinic for families, open every day.",
            "am": "በየቀኑ ክፍት የሆነ የቤተሰብ ክሊኒክ።",
        },
        "industry": "Health Care",
        "city": "Hawassa",
        "company_size": "11-50",
    },
]

# From the newest to the oldest. Places and kinds of work have the English names
# of `app/data/reference.py`: the apps translate those.
JOBS: list[dict] = [
    {
        "key": "accountant",
        "company": "market",
        "title": {"en": "Junior Accountant", "am": "ጀማሪ የሂሳብ ሠራተኛ"},
        "description": {
            "en": "You keep the daily accounts of three shops, check the cash reports and "
            "help to prepare the monthly tax papers.",
            "am": "የሦስት ሱቆችን የዕለት ሂሳብ ይይዛሉ፣ የገንዘብ ሪፖርቶችን ያረጋግጣሉ፣ እንዲሁም ወርሃዊ "
            "የግብር ሰነዶችን በማዘጋጀት ያግዛሉ።",
        },
        "responsibilities": {
            "en": ["Record sales and payments", "Check the cash of each shop"],
            "am": ["ሽያጭና ክፍያዎችን መመዝገብ", "የእያንዳንዱን ሱቅ ገንዘብ ማረጋገጥ"],
        },
        "requirements": {
            "en": ["Accounting", "Excel", "Peachtree"],
            "am": ["ሂሳብ አያያዝ", "ኤክሴል", "ፒችትሪ"],
        },
        "category": "Accounting and Finance",
        "place": ("Addis Ababa", "Addis Ababa"),
        "salary": (18_000, 24_000),
        "employment_type": "full-time",
        "experience_level": "entry",
        "education_level": "bachelor",
        "work_arrangement": "on-site",
        "days_left": 18,
        "vacancies": 2,
    },
    {
        "key": "developer",
        "company": "software",
        "title": {"en": "Mobile App Developer", "am": "የሞባይል መተግበሪያ ገንቢ"},
        "description": {
            "en": "You build and improve our apps for Android together with a team of four.",
            "am": "አራት አባላት ካሉት ቡድን ጋር የአንድሮይድ መተግበሪያዎቻችንን ይሠራሉ፣ ያሻሽላሉ።",
        },
        "requirements": {
            "en": ["React Native", "TypeScript"],
            "am": ["React Native", "TypeScript"],
        },
        "category": "Software Development",
        "place": ("Addis Ababa", "Addis Ababa"),
        "salary": (45_000, 65_000),
        "employment_type": "full-time",
        "experience_level": "mid",
        "education_level": "bachelor",
        "work_arrangement": "hybrid",
        "days_left": 25,
    },
    {
        "key": "nurse",
        "company": "clinic",
        "title": {"en": "Nurse", "am": "ነርስ"},
        "description": {
            "en": "You look after patients in the day shift and work closely with two doctors.",
            "am": "በቀን ፈረቃ ታካሚዎችን ይንከባከባሉ፣ ከሁለት ሐኪሞች ጋርም በቅርበት ይሠራሉ።",
        },
        "requirements": {
            "en": ["Nursing licence", "Patient care"],
            "am": ["የነርስነት ፈቃድ", "የታካሚ እንክብካቤ"],
        },
        "category": "Health Care",
        "place": ("Hawassa", "Sidama"),
        "salary": (15_000, 19_000),
        "employment_type": "full-time",
        "experience_level": "mid",
        "education_level": "diploma",
        "work_arrangement": "on-site",
        "days_left": 12,
        "vacancies": 3,
    },
    {
        "key": "finance",
        "company": "logistics",
        "title": {"en": "Finance Officer", "am": "የፋይናንስ ኦፊሰር"},
        "description": {
            "en": "You prepare payments to drivers and suppliers and keep the accounts up to date.",
            "am": "ለሹፌሮችና ለአቅራቢዎች የሚከፈሉ ክፍያዎችን ያዘጋጃሉ፣ ሂሳቡንም ወቅታዊ ያደርጋሉ።",
        },
        "requirements": {
            "en": ["Accounting", "Excel", "Tax reports"],
            "am": ["ሂሳብ አያያዝ", "ኤክሴል", "የግብር ሪፖርት"],
        },
        "category": "Accounting and Finance",
        "place": ("Adama", "Oromia"),
        "salary": (22_000, 28_000),
        "employment_type": "full-time",
        "experience_level": "entry",
        "education_level": "bachelor",
        "work_arrangement": "on-site",
        "days_left": 9,
    },
    {
        "key": "cashier",
        "company": "market",
        "title": {"en": "Cashier", "am": "ገንዘብ ተቀባይ"},
        "description": {
            "en": "You serve customers at the till and count the cash at the end of the day.",
            "am": "ደንበኞችን ያስተናግዳሉ፣ በቀኑ መጨረሻም ገንዘቡን ይቆጥራሉ።",
        },
        "requirements": {
            "en": ["Customer service", "Excel"],
            "am": ["የደንበኞች አገልግሎት", "ኤክሴል"],
        },
        "category": "Sales",
        "place": ("Addis Ababa", "Addis Ababa"),
        "salary": (9_000, 12_000),
        "employment_type": "part-time",
        "experience_level": "entry",
        "education_level": "high-school",
        "work_arrangement": "on-site",
        "days_left": 15,
        "vacancies": 4,
    },
    {
        "key": "driver",
        "company": "logistics",
        "title": {"en": "Delivery Driver", "am": "የዕቃ ማድረሻ ሹፌር"},
        "description": {
            "en": "You bring goods from Adama to shops in Addis Ababa.",
            "am": "ከአዳማ በአዲስ አበባ ወዳሉ ሱቆች ዕቃዎችን ያደርሳሉ።",
        },
        "requirements": {
            "en": ["Driving licence", "Two years of driving"],
            "am": ["መንጃ ፈቃድ", "የሁለት ዓመት የማሽከርከር ልምድ"],
        },
        "category": "Logistics and Driving",
        "place": ("Adama", "Oromia"),
        "salary": (13_000, 17_000),
        "employment_type": "full-time",
        "experience_level": "mid",
        "education_level": "none",
        "work_arrangement": "on-site",
        "days_left": 20,
        "vacancies": 5,
    },
    {
        "key": "payroll",
        "company": "software",
        "title": {"en": "Payroll Assistant", "am": "የደመወዝ ክፍያ ረዳት"},
        "description": {
            "en": "You prepare the salaries of forty people every month.",
            "am": "የአርባ ሠራተኞችን ደመወዝ በየወሩ ያዘጋጃሉ።",
        },
        "requirements": {
            "en": ["Accounting", "Excel", "Tax reports"],
            "am": ["ሂሳብ አያያዝ", "ኤክሴል", "የግብር ሪፖርት"],
        },
        "category": "Accounting and Finance",
        "place": ("Addis Ababa", "Addis Ababa"),
        "salary": (17_000, 21_000),
        "employment_type": "full-time",
        "experience_level": "mid",
        "education_level": "diploma",
        "work_arrangement": "hybrid",
        "days_left": 11,
    },
    {
        "key": "stock",
        "company": "logistics",
        "title": {"en": "Stock Controller", "am": "የመጋዘን ተቆጣጣሪ"},
        "description": {
            "en": "You count the goods in our store in Adama and write down what comes and goes.",
            "am": "በአዳማ በሚገኘው መጋዘናችን ያሉ ዕቃዎችን ይቆጥራሉ፣ የሚገባውንና የሚወጣውን ይመዘግባሉ።",
        },
        "requirements": {"en": ["Excel"], "am": ["ኤክሴል"]},
        "category": "Logistics and Driving",
        "place": ("Adama", "Oromia"),
        "salary": (14_000, 18_000),
        "employment_type": "full-time",
        "experience_level": "entry",
        "education_level": "diploma",
        "work_arrangement": "on-site",
        "days_left": 16,
    },
]

SEEKER_PROFILE: dict = {
    "first_name": {"en": "Sara", "am": "ሳራ"},
    "last_name": {"en": "Tesfaye", "am": "ተስፋዬ"},
    "title": {"en": "Accountant", "am": "የሂሳብ ሠራተኛ"},
    "bio": {
        "en": "I like clear numbers and tidy books. I have kept the accounts of a small shop "
        "for two years.",
        "am": "ግልጽ ቁጥሮችንና የተስተካከለ መዝገብን እወዳለሁ። ለሁለት ዓመታት የአንድ ትንሽ ሱቅ ሂሳብ ይዣለሁ።",
    },
    "skills": {
        "en": ["Accounting", "Excel", "Peachtree", "Tax reports"],
        "am": ["ሂሳብ አያያዝ", "ኤክሴል", "ፒችትሪ", "የግብር ሪፖርት"],
    },
    "degree": {"en": "BA", "am": "ቢኤ"},
    "field": {"en": "Accounting", "am": "አካውንቲንግ"},
    "school": {"en": "A university in Adama", "am": "በአዳማ የሚገኝ ዩኒቨርሲቲ"},
    "job": {"en": "Assistant accountant", "am": "ረዳት የሂሳብ ሠራተኛ"},
    "workplace": {"en": "A small shop in Adama", "am": "በአዳማ የሚገኝ ትንሽ ሱቅ"},
}

COVER_LETTER: Text = {
    "en": "I have kept the accounts of a small shop for two years and would like to do the "
    "same for your team.",
    "am": "ለሁለት ዓመታት የአንድ ትንሽ ሱቅ ሂሳብ ይዣለሁ፤ ለእናንተም ይህንኑ መሥራት እፈልጋለሁ።",
}
INTERVIEW_PLACE: Text = {
    "en": "Meda Logistics, Adama, second floor",
    "am": "ሜዳ ሎጂስቲክስ፣ አዳማ፣ ሁለተኛ ፎቅ",
}

EMPLOYER = {"en": ("Hanna", "Bekele"), "am": ("ሐና", "በቀለ")}

# Who writes (the applicant or not), what, and how many minutes after the one before.
MESSAGES: list[tuple[bool, Text, int]] = [
    (
        False,
        {
            "en": "Hello Sara, thank you for your application. We would like to meet you.",
            "am": "ሰላም ሳራ፣ ስላመለከቱ እናመሰግናለን። ልናገኝዎት እንፈልጋለን።",
        },
        0,
    ),
    (
        True,
        {
            "en": "Thank you, I am happy to come. Which papers should I bring?",
            "am": "አመሰግናለሁ፣ በደስታ እመጣለሁ። የትኞቹን ሰነዶች ይዤ ልምጣ?",
        },
        14,
    ),
    (
        False,
        {
            "en": "Please bring your ID and a copy of your degree. Ask for Hanna at the reception.",
            "am": "መታወቂያዎንና የዲግሪዎን ቅጂ ይዘው ይምጡ። እንግዳ መቀበያው ላይ ሐናን ይጠይቁ።",
        },
        9,
    ),
    (True, {"en": "I will. See you then!", "am": "እሺ፣ በቀጠሮው እንገናኝ!"}, 3),
]


async def remove_demo_data(session: AsyncSession) -> None:
    """The companies, jobs and applications go with the people."""
    emails = select(User.id).where(User.email.like(f"%{DOMAIN}"))
    for user_id in (await session.scalars(emails)).all():
        await delete_user_with_files(session, user_id)


async def create_demo_data(session: AsyncSession, language: str, password: str) -> None:
    await remove_demo_data(session)
    now = datetime.now(UTC)
    hashed_password = get_password_hash(password)

    def person(email: str, first_name: str, last_name: str, role: UserRole) -> User:
        return User(
            email=email,
            first_name=first_name,
            last_name=last_name,
            hashed_password=hashed_password,
            role=role,
            language=language,
            is_verified=True,
            email_verified_at=now,
            terms_version=settings.TERMS_VERSION or None,
            terms_accepted_at=now if settings.TERMS_VERSION else None,
        )

    # The schemas check the texts like the ones of a person.
    companies: dict[str, Company] = {}
    for entry in COMPANIES:
        owner = person(f"{entry['key']}{DOMAIN}", *EMPLOYER[language], UserRole.employer)
        session.add(owner)
        await session.flush()
        data = CompanyCreate(
            name=entry["name"][language],
            description=entry["description"][language],
            industry=entry["industry"],
            city=entry["city"],
            company_size=entry["company_size"],
        )
        company = Company(
            **data.model_dump(exclude_none=True),
            owner_id=owner.id,
            slug=f"{slugify(entry['name']['en'])}-demo",
            is_verified=True,
            verification_status="approved",
            verified_at=now,
        )
        company.profile_completeness, _ = company_completeness(company)
        session.add(company)
        companies[entry["key"]] = company
    await session.flush()

    jobs: dict[str, Job] = {}
    for age, entry in enumerate(JOBS):
        company = companies[entry["company"]]
        city, region = entry["place"]
        job_data = JobCreate(
            company_id=company.id,
            title=entry["title"][language],
            description=entry["description"][language],
            responsibilities=entry.get("responsibilities", {}).get(language, []),
            requirements=entry["requirements"][language],
            tags=entry["requirements"][language],
            location=city,
            region=region,
            salary_min=entry["salary"][0],
            salary_max=entry["salary"][1],
            application_deadline=now + timedelta(days=entry["days_left"]),
            industry=company.industry,
            vacancies=entry.get("vacancies", 1),
            **{
                field: entry[field]
                for field in (
                    "category",
                    "employment_type",
                    "experience_level",
                    "education_level",
                    "work_arrangement",
                )
            },
        )
        job = Job(
            **job_data.model_dump(),
            posted_by_id=company.owner_id,
            status="published",
            posted_date=now - timedelta(hours=2 + 20 * age),
        )
        session.add(job)
        jobs[entry["key"]] = job

    about = {field: text[language] for field, text in SEEKER_PROFILE.items()}
    seeker = person(SEEKER, about["first_name"], about["last_name"], UserRole.job_seeker)
    session.add(seeker)
    await session.flush()
    profile = JobSeekerProfileUpdate(
        title=about["title"],
        bio=about["bio"],
        skills=about["skills"],
        languages=[
            {"name": "Amharic", "proficiency": "native"},
            {"name": "English", "proficiency": "fluent"},
        ],
        experience_years=2,
        education=[
            {
                "institution": about["school"],
                "degree": about["degree"],
                "field_of_study": about["field"],
                "start_year": now.year - 6,
                "end_year": now.year - 3,
            }
        ],
        work_experience=[
            {
                "job_title": about["job"],
                "company": about["workplace"],
                "start_date": f"{now.year - 2}-01",
            }
        ],
        city="Addis Ababa",
        country="Ethiopia",
    )
    await ProfileService(session).update(
        seeker.id, profile.model_dump(mode="json", exclude_none=True)
    )
    resume = await ResumeService(session).make_from_profile(seeker)

    def apply(job: Job, steps: list[ApplicationStatus], **more: object) -> Application:
        application = Application(
            job_id=job.id,
            applicant_id=seeker.id,
            resume_id=resume.id,
            cover_letter=COVER_LETTER[language],
            status=steps[-1],
            applied_at=now - timedelta(days=4),
            status_change_count=len(steps) - 1,
            **more,
        )
        session.add(application)
        job.applications_count += 1
        return application

    applied, viewed = ApplicationStatus.APPLIED, ApplicationStatus.VIEWED
    interviewed = ApplicationStatus.INTERVIEWED
    at_ten = now.astimezone(ZoneInfo("Africa/Addis_Ababa")).replace(
        hour=10, minute=0, second=0, microsecond=0
    )
    sent = [
        (jobs["cashier"], [applied, viewed], {}),
        (
            jobs["finance"],
            [applied, viewed, interviewed],
            {
                "interview_date": at_ten + timedelta(days=3),
                "interview_place": INTERVIEW_PLACE[language],
                "interview_set_at": now - timedelta(days=1),
            },
        ),
    ]
    for job, steps, more in sent:
        application = apply(job, steps, **more)
        await session.flush()
        for day, status in enumerate(steps):
            session.add(
                ApplicationStatusChange(
                    application_id=application.id,
                    status=status,
                    changed_at=now - timedelta(days=4 - day),
                )
            )
    written_at = now - timedelta(hours=20)
    for from_applicant, text, minutes in MESSAGES:
        written_at += timedelta(minutes=minutes)
        session.add(
            ApplicationMessage(
                application_id=application.id,
                sender_id=seeker.id if from_applicant else jobs["finance"].posted_by_id,
                from_applicant=from_applicant,
                body=text[language],
                read_at=written_at,
                created_at=written_at,
            )
        )

    session.add_all(
        [
            SavedJob(user_id=seeker.id, job_id=jobs["developer"].id),
            SavedSearch(
                user_id=seeker.id,
                filters={"q": about["field"], "location": "Addis Ababa"},
            ),
            SavedSearch(user_id=seeker.id, filters={"location": "Adama", "salary_min": 15000}),
            CompanyFollow(user_id=seeker.id, company_id=companies["market"].id),
        ]
    )
    await session.commit()


def _read_password() -> str:
    password = os.environ.get("DEMO_PASSWORD") or getpass.getpass("Password for the accounts: ")
    if len(password) < 8:
        sys.exit("Use at least 8 characters.")
    return password


async def main(language: str) -> None:
    async with AsyncSessionLocal() as session:
        await create_demo_data(session, language, _read_password())
    print(f"Job seeker, for the mobile app: {SEEKER}")
    print("Employers, for the employer dashboard:")
    for entry in COMPANIES:
        print(f"  {entry['key']}{DOMAIN}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Fill a test copy with invented data")
    parser.add_argument("--language", choices=["en", "am"], default="en")
    parser.add_argument(
        "--test-copy",
        action="store_true",
        help="needed with APP_ENV=production, which test copies use too",
    )
    args = parser.parse_args()
    if settings.is_production and not args.test_copy:
        sys.exit(
            "APP_ENV is production. On the real service, people would apply for jobs that "
            "do not exist. If this is a test copy, add --test-copy."
        )
    asyncio.run(main(args.language))
