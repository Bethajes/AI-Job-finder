"""HTML bodies for transactional email.

Every value that comes from a user is escaped: names, job titles and notes
would otherwise let one user put markup into mail sent to another.
"""

from html import escape

from app.utils.translations import t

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
    language: str,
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
        notice = t(language, "If the button does not work, open this address:")
        safe_url = escape(url, quote=True)
        body += (
            f'<p style="text-align:center;margin:30px 0"><a href="{safe_url}" '
            f'style="background:{_BRAND};color:#fff;padding:12px 28px;border-radius:6px;'
            f'text-decoration:none;font-weight:bold">{escape(label)}</a></p>'
            f'<p style="color:#6b7280;font-size:13px">{notice}<br>{safe_url}</p>'
        )
    if footnote:
        body += f'<p style="color:#6b7280;font-size:13px">{footnote}</p>'
    greeting = (
        t(language, "Hi {name},", name=escape(first_name)) if first_name else t(language, "Hello,")
    )
    return (
        f'<!DOCTYPE html><html lang="{language}"><head><meta charset="utf-8"></head>'
        '<body style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;color:#111827">'
        f'<h2 style="color:{_BRAND}">{escape(heading)}</h2><p>{greeting}</p>{body}'
        '<hr style="border:none;border-top:1px solid #e5e7eb;margin:30px 0">'
        f'<p style="color:#6b7280;font-size:12px">{APP_NAME}</p></body></html>'
    )


def _bold(value: str) -> str:
    return f"<strong>{escape(value)}</strong>"


# ── Account ─────────────────────────────────────────────────────────


def verification_email_html(
    language: str, verification_url: str, first_name: str
) -> tuple[str, str]:
    return t(language, "Verify your email - {app}", app=APP_NAME), _layout(
        language,
        t(language, "Welcome to {app}", app=APP_NAME),
        first_name,
        [
            t(
                language,
                "Thank you for creating an account. Please confirm that this is your email address.",
            )
        ],
        button=(t(language, "Verify email"), verification_url),
        footnote=t(
            language,
            "The link works for 24 hours. If you did not create an account, ignore this email.",
        ),
    )


def resend_verification_html(
    language: str, verification_url: str, first_name: str
) -> tuple[str, str]:
    return t(language, "Verify your email - {app}", app=APP_NAME), _layout(
        language,
        t(language, "Verify your email"),
        first_name,
        [t(language, "Here is the new verification link you asked for.")],
        button=(t(language, "Verify email"), verification_url),
        footnote=t(language, "The link works for 24 hours."),
    )


def welcome_email_html(language: str, first_name: str) -> tuple[str, str]:
    return t(language, "Your {app} account is verified", app=APP_NAME), _layout(
        language,
        t(language, "Your email is verified"),
        first_name,
        [
            t(
                language,
                "Your email address is confirmed and your {app} account is ready to use.",
                app=APP_NAME,
            )
        ],
    )


def password_reset_html(language: str, reset_url: str, first_name: str) -> tuple[str, str]:
    return t(language, "Reset your password - {app}", app=APP_NAME), _layout(
        language,
        t(language, "Reset your password"),
        first_name,
        [t(language, "We received a request to reset the password of your account.")],
        button=(t(language, "Choose a new password"), reset_url),
        footnote=t(
            language,
            "The link works once and expires in 1 hour. If you did not ask for this, "
            "ignore this email; your password stays the same.",
        ),
    )


def password_changed_html(language: str, first_name: str) -> tuple[str, str]:
    return t(language, "Your password was changed - {app}", app=APP_NAME), _layout(
        language,
        t(language, "Your password was changed"),
        first_name,
        [
            t(
                language,
                "The password of your account was just changed, and other devices were signed out.",
            ),
            t(
                language,
                "If this was not you, reset your password now using “Forgot password” "
                "on the sign-in page.",
            ),
        ],
    )


# ── Applications ────────────────────────────────────────────────────


def application_confirmation_html(
    language: str, first_name: str, job_title: str, company_name: str
) -> tuple[str, str]:
    return t(language, "Application received: {job}", job=job_title), _layout(
        language,
        t(language, "Application received"),
        first_name,
        [
            t(
                language,
                "Your application for {job} at {company} was submitted.",
                job=_bold(job_title),
                company=_bold(company_name),
            ),
            t(language, "We will email you when its status changes."),
        ],
    )


def new_application_employer_html(
    language: str, employer_first_name: str, applicant_name: str, job_title: str
) -> tuple[str, str]:
    return t(language, "New application: {job}", job=job_title), _layout(
        language,
        t(language, "New application"),
        employer_first_name,
        [
            t(
                language,
                "{name} applied for {job}.",
                name=_bold(applicant_name),
                job=_bold(job_title),
            ),
            t(language, "Open your employer dashboard to review the application."),
        ],
    )


def applicants_waiting_html(
    language: str, first_name: str, company: str, count: int
) -> tuple[str, str]:
    return t(language, "Applicants are waiting: {company}", company=company), _layout(
        language,
        t(language, "Applicants are waiting"),
        first_name,
        [
            t(
                language,
                "New applicants at {company} who have waited more than three days: {count}.",
                company=_bold(company),
                count=_bold(str(count)),
            ),
            t(
                language,
                "Open your employer dashboard to look at them. Each one hears about it when "
                "you change the status, so nobody has to guess.",
            ),
        ],
    )


def new_message_html(
    language: str, first_name: str, sender: str, job_title: str, *, to_employer: bool
) -> tuple[str, str]:
    paragraphs = [
        t(
            language,
            "{name} wrote to you about {job}.",
            name=_bold(sender),
            job=_bold(job_title),
        )
    ]
    if to_employer:
        paragraphs.append(
            t(language, "Open the applicant in your employer dashboard to read and answer it.")
        )
    else:
        paragraphs += [
            t(language, "Open the application in the JobFinder app to read and answer it."),
            t(
                language,
                "Never pay money to get a job. If a message asks for it, report the message.",
            ),
        ]
    return t(language, "New message: {job}", job=job_title), _layout(
        language, t(language, "New message"), first_name, paragraphs
    )


def interview_reminder_html(
    language: str,
    first_name: str,
    job_title: str,
    time: str,
    *,
    company: str | None,
    applicant: str,
    place: str | None,
    is_confirmed: bool,
) -> tuple[str, str]:
    """For the applicant when `company` is given, and otherwise for the employer."""
    paragraphs = []
    if company:
        paragraph = t(
            language,
            "Your interview for {job} at {company}: {time}.",
            job=_bold(job_title),
            company=_bold(company),
            time=_bold(time),
        )
    else:
        paragraph = t(
            language,
            "Interview with {name} for {job}: {time}.",
            name=_bold(applicant),
            job=_bold(job_title),
            time=_bold(time),
        )
        if is_confirmed:
            paragraphs.append(t(language, "{name} has confirmed.", name=escape(applicant)))
        else:
            paragraphs.append(
                t(language, "{name} has not confirmed yet.", name=escape(applicant))
            )
    if place:
        paragraphs.insert(0, t(language, "Place: {place}", place=_bold(place)))
    return t(language, "Interview soon: {job}", job=job_title), _layout(
        language,
        t(language, "Interview soon"),
        first_name,
        [
            paragraph,
            *paragraphs,
            t(language, "If the time no longer suits you, write a message in the application."),
        ],
    )


def interview_planned_html(
    language: str,
    first_name: str,
    job_title: str,
    company: str,
    time: str,
    place: str | None,
    *,
    is_change: bool,
) -> tuple[str, str]:
    """For the applicant, when the employer sets or changes the time or the place."""
    heading = (
        t(language, "Your interview has changed")
        if is_change
        else t(language, "Your interview is planned")
    )
    paragraphs = [
        t(
            language,
            "Your interview for {job} at {company}: {time}.",
            job=_bold(job_title),
            company=_bold(company),
            time=_bold(time),
        )
    ]
    if place:
        paragraphs.append(t(language, "Place: {place}", place=_bold(place)))
    paragraphs.append(
        t(language, "Open the application in the JobFinder app to confirm that you will come.")
    )
    return f"{heading}: {job_title}", _layout(language, heading, first_name, paragraphs)


def application_status_update_html(
    language: str,
    first_name: str,
    job_title: str,
    company_name: str,
    new_status: str,
    interview_time: str | None = None,
    interview_place: str | None = None,
) -> tuple[str, str]:
    paragraphs = [
        t(
            language,
            "Your application for {job} at {company} is now {status}.",
            job=_bold(job_title),
            company=_bold(company_name),
            status=_bold(t(language, STATUS_LABELS[new_status])),
        )
    ]
    if interview_time:
        paragraphs.append(t(language, "Interview: {time}.", time=_bold(interview_time)))
        if interview_place:
            paragraphs.append(t(language, "Place: {place}", place=_bold(interview_place)))
        paragraphs.append(
            t(language, "Open the application in the JobFinder app to confirm that you will come.")
        )
    return t(language, "Application update: {job}", job=job_title), _layout(
        language, t(language, "Application update"), first_name, paragraphs
    )


def application_withdrawn_confirmation_html(
    language: str, first_name: str, job_title: str, company_name: str
) -> tuple[str, str]:
    return t(language, "Application withdrawn: {job}", job=job_title), _layout(
        language,
        t(language, "Application withdrawn"),
        first_name,
        [
            t(
                language,
                "You withdrew your application for {job} at {company}.",
                job=_bold(job_title),
                company=_bold(company_name),
            )
        ],
    )


# ── Companies ───────────────────────────────────────────────────────

# For each result: the heading, which is also the title of the notification, and the text.
VERIFICATION_RESULTS = {
    "approved": ("Company verified", "{company} is now verified and shows the verified badge."),
    "rejected": ("Company verification declined", "{company} could not be verified."),
}
VERIFICATION_REOPENED = ("Company under review", "{company} is being reviewed again.")


def company_verification_result_html(
    language: str, first_name: str, company_name: str, status: str, admin_notes: str | None = None
) -> tuple[str, str]:
    title, outcome = VERIFICATION_RESULTS.get(status, VERIFICATION_REOPENED)
    heading = t(language, title)
    paragraphs = [t(language, outcome, company=_bold(company_name))]
    if admin_notes:
        paragraphs.append(t(language, "Note from the reviewer: {note}", note=escape(admin_notes)))
    return f"{heading}: {company_name}", _layout(language, heading, first_name, paragraphs)


def job_taken_down_html(
    language: str, first_name: str, job_title: str, note: str | None
) -> tuple[str, str]:
    paragraphs = [
        t(
            language,
            "A moderator took down {job}. Job seekers no longer see it.",
            job=_bold(job_title),
        )
    ]
    if note:
        paragraphs.append(t(language, "Note from the moderator: {note}", note=escape(note)))
    return t(language, "Job taken down: {job}", job=job_title), _layout(
        language, t(language, "Job taken down"), first_name, paragraphs
    )


def company_invitation_html(
    language: str, url: str, inviter: str, company_name: str, days: int
) -> tuple[str, str]:
    return t(language, "Join {company} on {app}", company=company_name, app=APP_NAME), _layout(
        language,
        t(language, "Join {company}", company=company_name),
        None,
        [
            t(
                language,
                "{inviter} would like you to help with the jobs and applicants of {company}.",
                inviter=_bold(inviter),
                company=_bold(company_name),
            ),
            t(
                language,
                "Sign in to the employer dashboard with this email address, or create an "
                "employer account with it. The invitation waits for you there.",
            ),
        ],
        button=(t(language, "Open the invitation"), url),
        footnote=t(
            language,
            "The invitation is open for {days} days. If you do not know this person, "
            "ignore this email.",
            days=days,
        ),
    )
