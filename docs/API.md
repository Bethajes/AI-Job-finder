# JobFinder API

Base URL:

```text
/api/v1
```

All endpoints are prefixed with `/api/v1`.

Interactive documentation is available at:

```text
/docs
```

OpenAPI schema:

```text
/api/v1/openapi.json
```

---

## Health

### GET /api/v1/health

Basic liveness check.

Response:

```json
{
  "status": "ok"
}
```

---

## Planned Endpoints (not yet implemented)

The following endpoint groups are planned for V1. They are listed here so the
API surface is documented in advance, but they are **not implemented yet**.

```text
/api/v1/auth/...
/api/v1/users/...
/api/v1/companies/...
/api/v1/jobs/...
/api/v1/applications/...
```

## Authentication

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | Create a job seeker or employer. Admins cannot register. |
| POST | `/auth/login` | Returns an access and a refresh token |
| POST | `/auth/refresh` | Swaps the refresh token for a new pair |
| POST | `/auth/logout` | Ends this session |
| POST | `/auth/logout-all` | Ends every session of the user |
| GET | `/auth/me` | The signed-in user |
| POST | `/auth/verify-email` | Confirms an address with the emailed token |
| POST | `/auth/resend-verification` | Sends the verification email again |
| POST | `/auth/forgot-password` | Emails a reset link. Same answer for unknown addresses. |
| POST | `/auth/reset-password` | Sets a new password and ends every session |

## Own account

| Method | Path | Purpose |
| --- | --- | --- |
| GET, PATCH | `/users/me` | Read or change name and phone |
| POST | `/users/me/change-password` | Ends the user's other sessions |
| DELETE | `/users/me` | Deletes the account for good. Needs the password. |
