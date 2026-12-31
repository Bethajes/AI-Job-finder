"""The list of applicants as a spreadsheet.

Not CSV: Excel shows Amharic and phone numbers wrongly there, and would run a
name such as `=HYPERLINK(...)` as a formula. Here every text stays a text.
"""

from collections.abc import Sequence
from datetime import datetime
from io import BytesIO

from xlsxwriter import Workbook

from app.models.application import Application
from app.utils.translations import ETHIOPIA_TIME, t

STATUS_LABELS = {
    "applied": "New",
    "viewed": "Under review",
    "shortlisted": "Shortlisted",
    "interviewed": "Interview",
    "offered": "Offer made",
    "hired": "Accepted",
    "rejected": "Rejected",
    "withdrawn": "Withdrawn",
}


def draw_applicants(applications: Sequence[Application], language: str) -> bytes:
    columns = [
        (t(language, "Name"), 24),
        (t(language, "Status"), 16),
        (t(language, "Job"), 28),
        (t(language, "Company"), 24),
        (t(language, "Applied on"), 17),
        (t(language, "Email"), 30),
        (t(language, "Phone"), 16),
        (t(language, "Profession"), 24),
        (t(language, "City"), 14),
        (t(language, "Years of experience"), 12),
        (t(language, "Skills for the job"), 30),
        (t(language, "Interview time"), 17),
        (t(language, "Interview place"), 28),
        (t(language, "Answers"), 50),
        (t(language, "Your notes"), 30),
    ]
    buffer = BytesIO()
    with Workbook(buffer, {"in_memory": True}) as book:
        sheet = book.add_worksheet(t(language, "Applicants"))
        heading = book.add_format({"bold": True, "bottom": 1})
        wrapped = book.add_format({"text_wrap": True, "valign": "top"})
        top = book.add_format({"valign": "top"})
        time = book.add_format({"num_format": "yyyy-mm-dd hh:mm", "valign": "top", "align": "left"})
        for column, (label, width) in enumerate(columns):
            sheet.set_column(column, column, width)
            sheet.write_string(0, column, label, heading)
        sheet.freeze_panes(1, 1)
        sheet.autofilter(0, 0, max(len(applications), 1), len(columns) - 1)

        for row, application in enumerate(applications, start=1):
            applicant = application.applicant
            profile = applicant.job_seeker_profile
            values = [
                f"{applicant.first_name} {applicant.last_name}",
                t(language, STATUS_LABELS[str(getattr(application.status, "value", application.status))]),
                application.job.title,
                application.job.company.name,
                application.applied_at,
                applicant.email,
                applicant.phone,
                profile and profile.title,
                profile and profile.city,
                profile.experience_years if profile else None,
                ", ".join(application.matching_skills),
                application.interview_date,
                application.interview_place,
                "\n".join(f"{item['question']} {item['answer']}" for item in application.answers),
                application.employer_notes,
            ]
            for column, value in enumerate(values):
                if isinstance(value, datetime):
                    local = value.astimezone(ETHIOPIA_TIME).replace(tzinfo=None)
                    sheet.write_datetime(row, column, local, time)
                elif isinstance(value, int):
                    sheet.write_number(row, column, value, top)
                elif value:
                    # Never `write`, which turns some texts into formulas and links.
                    sheet.write_string(row, column, value, wrapped if column >= 10 else top)
    return buffer.getvalue()
