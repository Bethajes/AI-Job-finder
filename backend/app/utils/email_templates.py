"""HTML bodies for transactional email.

Every value that comes from a user is escaped: names, job titles and notes
would otherwise let one user put markup into mail sent to another.
"""

from html import escape

APP_NAME = "JobFinder"
_BRAND = "#0f766e"

STATUS_LABELS = {
    "applied": "submitted",
    "viewed": "under review",
    "shortlisted": "shortlisted",
    "interviewed": "at the interview stage",
    "offered": "at the offer stage",
    "hired": "accepted",
    "rejected": "not successful this time",
    "withdrawn": "withdrawn",
}


def _layout(
    heading: str,
    first_name: str | None,
    paragraphs: list[str],
    *,
    button: tuple[str, str] | None = None,
    footnote: str | None = None,
) -> str:
    """Wrap already-escaped paragraphs in the shared layout."""
    body = "".join(f"<p>{text}</p>" for text in paragraphs)
    if button:
        label, url = button
        safe_url = escape(url, quote=True)
        body += (
            f'<p style="text-align:center;margin:30px 0"><a href="{safe_url}" '
            f'style="background:{_BRAND};color:#fff;padding:12px 28px;border-radius:6px;'
            f'text-decoration:none;font-weight:bold">{escape(label)}</a></p>'
            f'<p style="color:#6b7280;font-size:13px">If the button does not work, open this '
            f"address:<br>{safe_url}</p>"
        )
    if footnote:
        body += f'<p style="color:#6b7280;font-size:13px">{footnote}</p>'
    greeting = f"Hi {escape(first_name)}," if first_name else "Hello,"
    return (
        '<!DOCTYPE html><html><head><meta charset="utf-8"></head>'
        '<body style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;color:#111827">'
        f'<h2 style="color:{_BRAND}">{escape(heading)}</h2><p>{greeting}</p>{body}'
        '<hr style="border:none;border-top:1px solid #e5e7eb;margin:30px 0">'
        f'<p style="color:#6b7280;font-size:12px">{APP_NAME}</p></body></html>'
    )


def _bold(value: str) -> str:
    return f"<strong>{escape(value)}</strong>"


# ── Account ─────────────────────────────────────────────────────────


def verification_email_html(verification_url: str, first_name: str) -> tuple[str, str]:
    return f"Verify your email - {APP_NAME}", _layout(
        f"Welcome to {APP_NAME}",
        first_name,
        ["Thank you for creating an account. Please confirm that this is your email address."],
        button=("Verify email", verification_url),
        footnote="The link works for 24 hours. If you did not create an account, ignore this email.",
    )


def resend_verification_html(verification_url: str, first_name: str) -> tuple[str, str]:
    return f"Verify your email - {APP_NAME}", _layout(
        "Verify your email",
        first_name,
        ["Here is the new verification link you asked for."],
        button=("Verify email", verification_url),
        footnote="The link works for 24 hours.",
    )


def welcome_email_html(first_name: str) -> tuple[str, str]:
    return f"Your {APP_NAME} account is verified", _layout(
        "Your email is verified",
        first_name,
        [f"Your email address is confirmed and your {APP_NAME} account is ready to use."],
    )


def password_reset_html(reset_url: str, first_name: str) -> tuple[str, str]:
    return f"Reset your password - {APP_NAME}", _layout(
        "Reset your password",
        first_name,
        ["We received a request to reset the password of your account."],
        button=("Choose a new password", reset_url),
        footnote=(
            "The link works once and expires in 1 hour. If you did not ask for this, "
            "ignore this email; your password stays the same."
        ),
    )


def password_changed_html(first_name: str) -> tuple[str, str]:
    return f"Your password was changed - {APP_NAME}", _layout(
        "Your password was changed",
        first_name,
        [
            "The password of your account was just changed, and other devices were signed out.",
            "If this was not you, reset your password now using “Forgot password” on the sign-in page.",
        ],
    )


# ── Applications ────────────────────────────────────────────────────


def application_confirmation_html(
    first_name: str, job_title: str, company_name: str
) -> tuple[str, str]:
    return f"Application received: {job_title}", _layout(
        "Application received",
        first_name,
        [
            f"Your application for {_bold(job_title)} at {_bold(company_name)} was submitted.",
            "We will email you when its status changes.",
        ],
    )


def new_application_employer_html(
    employer_first_name: str, applicant_name: str, job_title: str
) -> tuple[str, str]:
    return f"New application: {job_title}", _layout(
        "New application",
        employer_first_name,
        [
            f"{_bold(applicant_name)} applied for {_bold(job_title)}.",
            "Open your employer dashboard to review the application.",
        ],
    )


def application_status_update_html(
    first_name: str,
    job_title: str,
    company_name: str,
    new_status: str,
    interview_time: str | None = None,
) -> tuple[str, str]:
    label = STATUS_LABELS.get(new_status, new_status)
    paragraphs = [
        f"Your application for {_bold(job_title)} at {_bold(company_name)} is now {_bold(label)}."
    ]
    if interview_time:
        paragraphs.append(f"Interview: {_bold(interview_time)}.")
    return f"Application update: {job_title}", _layout(
        "Application update", first_name, paragraphs
    )


def application_withdrawn_confirmation_html(
    first_name: str, job_title: str, company_name: str
) -> tuple[str, str]:
    return f"Application withdrawn: {job_title}", _layout(
        "Application withdrawn",
        first_name,
        [f"You withdrew your application for {_bold(job_title)} at {_bold(company_name)}."],
    )


# ── Companies ───────────────────────────────────────────────────────


def company_verification_result_html(
    first_name: str, company_name: str, status: str, admin_notes: str | None = None
) -> tuple[str, str]:
    outcomes = {
        "approved": ("Company verified", "is now verified and shows the verified badge."),
        "rejected": ("Company verification declined", "could not be verified."),
    }
    heading, outcome = outcomes.get(status, ("Company under review", "is being reviewed again."))
    paragraphs = [f"{_bold(company_name)} {outcome}"]
    if admin_notes:
        paragraphs.append(f"Note from the reviewer: {escape(admin_notes)}")
    return f"{heading}: {company_name}", _layout(heading, first_name, paragraphs)


def job_taken_down_html(first_name: str, job_title: str, note: str | None) -> tuple[str, str]:
    paragraphs = [f"A moderator took down {_bold(job_title)}. Job seekers no longer see it."]
    if note:
        paragraphs.append(f"Note from the moderator: {escape(note)}")
    return f"Job taken down: {job_title}", _layout("Job taken down", first_name, paragraphs)


def company_invitation_html(url: str, inviter: str, company_name: str, days: int) -> tuple[str, str]:
    return f"Join {company_name} on {APP_NAME}", _layout(
        f"Join {company_name}",
        None,
        [
            f"{_bold(inviter)} would like you to help with the jobs and applicants of "
            f"{_bold(company_name)}.",
            "Sign in to the employer dashboard with this email address, or create an employer "
            "account with it. The invitation waits for you there.",
        ],
        button=("Open the invitation", url),
        footnote=f"The invitation is open for {days} days. If you do not know this person, "
        "ignore this email.",
    )
