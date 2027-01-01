# Security

## Sessions

- Passwords are hashed with bcrypt. Input over 72 bytes, bcrypt's limit, is refused.
- Every sign-in creates a row in `auth_sessions`. Access and refresh tokens carry its id, and
  each request checks that the session is still active, so signing out takes effect at once.
- A refresh token works once. The previous token stays valid for 30 seconds, so that two
  requests racing on a slow connection do not sign the user out. Any later reuse means that
  the token was copied, and ends the session.
- Changing the password ends the user's other sessions. Resetting it ends all of them.
- A reset link expires, and stops working once the password has changed.

## Roles

- Roles are `job_seeker`, `employer` and `admin`, and are checked by the API on every request.
  Hidden buttons in the web and mobile apps are a convenience and protect nothing.
- Nobody can register as an administrator. Use `backend/scripts/create_admin.py`.
- Managing administrators and deleting users or companies for good is limited to the addresses
  in `SUPER_ADMIN_EMAILS`. Every admin change is written to the audit log.

## Requests

- The API reads tokens from the `Authorization` header and never from a cookie, so another
  site cannot make a signed-in browser act on it (CSRF).
- Every query goes through SQLAlchemy with bound parameters, and every body through a Pydantic
  model.
- A record is looked up together with its owner. Another company's job or applicant answers
  404, the same as one that does not exist.
- A request is cut off at 6 MB.
- The API sends `nosniff`, frame and referrer headers, a policy that lets its answers run
  nothing, `no-store`, and HSTS in production. The dashboards send their own content security
  policy (`next.config.ts`).
- With `APP_ENV=production` the API refuses to start with placeholder secrets, `DEBUG`, or
  wildcard CORS, and does not serve `/docs`. Unexpected errors answer with a plain message.

## Rate limits

On in production, for each `RATE_LIMIT_PERIOD` (60 seconds):

| Applies to | Variable | Counted per |
| --- | --- | --- |
| Sign-in, registration, reset, password change | `AUTH_RATE_LIMIT_REQUESTS` | address |
| Sign-in attempts | `LOGIN_RATE_LIMIT_REQUESTS` | account |
| Sending messages | `MESSAGE_RATE_LIMIT_REQUESTS` | account |
| Uploads, applying, reporting, admin routes | `RATE_LIMIT_REQUESTS` | address |

Ethiopian mobile networks put many people behind one address. That is why the limit for an
address is generous and the limit for an account is low.

The address comes from the connection, unless one of these says where else to look. Anyone can
send these headers, so set only the one that your host overwrites:

- `CLIENT_IP_HEADER`: `cf-connecting-ip` on Render, `x-real-ip` on Railway.
- `TRUSTED_PROXY_COUNT`: how many proxies of your own append to `X-Forwarded-For`.

## Files

- The type of an upload is decided from its contents, not from its name.
- Photos and logos are limited to JPEG, PNG and WebP and are saved again as WebP. That removes
  the place where a photo was taken and anything hidden in the file.
- CVs are private and are only served through the API: to their owner, and to an employer who
  received one with an application, until the applicant withdraws it. Administrators cannot
  open them.

## Messages

- Only the applicant and the people of the company can read a conversation. For everyone else,
  administrators included, it answers 404.
- An administrator sees a message only after the other side reported it, and never the messages
  around it. Removing it hides the text from both sides and is written to the audit log.
- Messages, jobs and company pages with plain insults are refused (`app/utils/insults.py`). A list of words
  cannot find everything, so reports stay important.
- Either side can block the other. That ends the messages between this person and this company in every
  application. The other side sees a closed conversation, not who closed it. Changes of the status still arrive.
- Emails and notifications say who wrote and about which job, not what.
- Messages are not encrypted end to end: whoever can read the database can read them.

## Personal data

Job seekers and employers can download what is kept about them (`GET /users/me/data`) and delete their account, in the apps. `/delete-account` in the employer dashboard deletes it without the
app. It never stores the session that it opens.
The file has no password, no data of other people except what they wrote to the person or did with their
application, and no private notes of employers or administrators. A test fails when a new table refers to a
user and nobody decided whether it belongs in the file.

## Logs

Production logs are JSON, one line for each request, with an id that the answer repeats in
`X-Request-ID`. They hold no bodies, tokens or query strings. Sentry, when `SENTRY_DSN` is
set, gets errors without personal data.

## Dependencies

Checked on 2026-12-31 with `pip-audit` and `npm audit --omit=dev`:

- Dashboards: nothing found.
- API: CVE-2026-137940 in Pillow 13.0.0, which had no fixed release. It crashes programs that
  divide images with `ImageMath`. The API does not use `ImageMath` and does not open TIFF
  files, so it is not affected. Update Pillow when a fix is out.
- Mobile app: 13 moderate findings, all in Expo's build tools. They are not part of the app.

## Known trade-off

The web dashboards keep tokens in `localStorage`, which a cross-site scripting bug could read.
React escapes all output and the apps never render raw HTML. Moving to `HttpOnly` cookies
needs the API and the dashboards on one site, and CSRF protection.
