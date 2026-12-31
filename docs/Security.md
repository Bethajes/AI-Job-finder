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

- Sign-in, registration and reset have their own, lower rate limit (`AUTH_RATE_LIMIT_REQUESTS`).
- `X-Forwarded-For` is ignored unless `TRUSTED_PROXY_COUNT` says how many proxies add to it.
- The API reads tokens from the `Authorization` header and never from a cookie, so another
  site cannot make a signed-in browser act on it (CSRF).
- With `APP_ENV=production` the API refuses to start with placeholder secrets, `DEBUG`, or
  wildcard CORS.

## Known trade-off

The web dashboards keep tokens in `localStorage`, which a cross-site scripting bug could read.
React escapes all output and the apps never render raw HTML. Moving to `HttpOnly` cookies
needs the API and the dashboards on one site, and CSRF protection.
