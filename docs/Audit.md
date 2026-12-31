# JobFinder V1 implementation audit

Date: 31 December 2026. Baseline: `main` at `8c49723` plus the unmerged
`feature/launch` branch at `0a3f17a`.

Method: every source file was read, the test suites and builds were run, and
suspected defects were reproduced with live requests against PostgreSQL 16.
Items marked **reproduced** were confirmed that way; the others come from
reading the code. Progress on each item is tracked in
[Roadmap.md](Roadmap.md).

## 1. State of the repository

| Finding | Detail |
| --- | --- |
| Most of the front-end work was unmerged | The employer/admin web app, the mobile job features and rate limiting existed only on `feature/launch`. On `main` both dashboards were empty files. |
| `develop` was stale | 11 commits behind `main`, with nothing of its own. Feature PRs had gone straight to `main`. |
| Two mobile folders | `mobile-app/` held 17 empty Python files; the real app lived in `ethiopian-jobs-mobile/`. |
| Admin app location | `admin-dashboard/` is empty. The admin console is inside `employer-dashboard/` under `/admin`, which differs from the documented architecture. |
| Documentation out of date | `API.md`, `Database.md` and `Roadmap.md` described everything after the health check as "planned". |
| No CI | There was no `.github/workflows`. |

## 2. What works

- Backend: 158 tests passed at the baseline. Registration, login, token
  refresh, email verification, job seeker profiles, job CRUD, full-text search,
  applications, saved jobs, push-token storage, admin users/companies/jobs,
  statistics and audit logs.
- Migrations apply cleanly to an empty database.
- Web and mobile apps type-check, lint and build.
- The mobile app browses, searches, filters, saves and applies using the real
  API. The employer app manages jobs and applicants using the real API.

## 3. Missing functionality

| Area | Missing |
| --- | --- |
| Authentication | Password reset, change password, token revocation, account update (`/users/me`), pages for the email-verification link |
| Companies | **Creating a company** (reproduced: no endpoint exists, so an employer can never post a job through the product), logo upload UI, submitting for verification |
| Job seekers | Mobile screens to edit the profile, education, experience, skills, languages, photo and CV; stored CVs; completeness indicator |
| Jobs | Industry, education and work-arrangement (on-site/hybrid/remote) fields and filters; automatic expiry after the deadline |
| Files | Any way to download a CV (see section 4) |
| Notifications | An in-app notification list; mobile push registration |
| Administration | Reported content, application monitoring, reactivating a suspended company |
| Testing | Any front-end, mobile or end-to-end test |

## 4. Broken functionality

| Problem | Evidence |
| --- | --- |
| CV links are dead with local storage | Reproduced: the API returns `/uploads/...`, which nothing serves (404) |
| Account settings do nothing | The "Save" button only shows a success message; no request is sent |
| Registering with a used phone number returns 500 | Reproduced: unhandled unique-constraint error |
| Malformed ids return 500 | Reproduced on company profiles and saved jobs |
| Applicant status menu offers forbidden moves | The menu lists every status, and the API rejects most of them with 400 |
| Email verification link is a dead page | It points to `/auth/verify-email` on the first CORS origin; no such page exists |
| Jobs never expire | `expire_overdue_jobs()` is never called |
| New-job alerts ignore the job | Keywords are computed, then discarded; everyone in the same city is notified, or everyone when no city is set |
| Employers with several companies | Applicant lists use an arbitrary one of them |
| `docker compose up` could not start the API | Two required settings were not passed, and migrations never ran |
| `create_admin.py` crashes for an existing user | Reproduced: `ResourceClosedError` |
| Lockfiles pointed at a third-party npm mirror | Every package resolved to `registry.npmmirror.com`; installs hang where it is blocked |
| No mobile navigation in the web app | The sidebar is hidden below the `md` breakpoint with no replacement |

## 5. Security weaknesses

| Severity | Weakness | Evidence |
| --- | --- | --- |
| Critical | **Anyone can register as an administrator** by sending `"role": "admin"` | Reproduced: 201, then `GET /admin/users` returned 200 |
| Critical | Dependencies with published remote-code-execution and denial-of-service advisories (Next.js 16.3, Starlette 0.27, Pillow 10, python-jose/ecdsa) | `npm audit`, `pip-audit` |
| High | Two secret keys were committed in `backend/.env` in the first commit of this public repository | Git history. The file is gone, the values are not. **Never use those values; if any deployment did, rotate them.** |
| High | CVs uploaded to Cloudinary are public to anyone with the link | Uploaded with the default public delivery type |
| High | Logout does nothing; refresh tokens can be reused for 7 days, even after logout | Reproduced: both reuses returned 200 |
| High | Jobs hidden or rejected by moderators stay reachable: direct link, new applications, and the employer can republish a rejected job | Reproduced |
| Medium | Profile CV and image links accept any text, including `javascript:` URLs, which employers and admins would open | Reproduced |
| Medium | Employers can mark their own jobs as featured | Reproduced |
| Medium | Rate limits trust a client-supplied `X-Forwarded-For`, so they can be bypassed | Code |
| Medium | Suspending a company leaves its published jobs visible | Code: listings do not check the company |
| Medium | Validation errors echo the submitted value, including passwords | Code |
| Medium | After login, the web app follows any `next` address, including other sites | Code |
| Medium | Production would start with placeholder secrets | Code |
| Low | Accounts differing only in letter case can coexist | Reproduced |
| Low | Any signed-in user can remove another user's push token if they know it | Code |

No SQL injection was found: all queries are parameterised.

## 6. Database

- The schema is sound: UUID keys, foreign keys with deliberate cascades,
  timestamps, and a GIN index for full-text search.
- `device_tokens.token_hash` had two identical unique constraints.
- "One active application per job" is enforced only in code, so two
  simultaneous requests can both succeed.
- Status columns accept any string.
- The admin list searches use leading-wildcard matches, which need trigram
  indexes as data grows.

## 7. Testing gaps

- The tests emptied whatever database `DATABASE_URL` pointed to, **including a
  developer's own data**.
- No test covered role escalation, token reuse, or moderation bypass.

## 8. Deployment limitations

- `DEPLOYMENT.md` referred to a missing `.env.production.example`, contained an
  admin-creation command that could not run, and marked launch checks (restore
  tested, monitoring set up) as done with nothing to show for it.
- `SENTRY_DSN` was accepted but Sentry was never started.
- Needs accounts before it can be verified for real: Cloudinary, Resend,
  Firebase, Sentry, Vercel, Railway or Render, Expo EAS.

## 9. Fixed together with this audit

Unmerged work integrated; one mobile folder; dependencies upgraded to versions
without known advisories (mobile build tooling still reports 12 moderate ones
with no compatible fix); lockfiles back on the official registry; CI added;
Docker development stack repaired; production refuses unsafe settings;
validation errors no longer echo input; tests use their own database; duplicate
constraint removed; `create_admin.py` fixed.

## 10. Priorities

The order follows the brief's phases. Authentication comes first because it
contains the administrator hole, then company creation, because no employer can
use the product without it.

## 11. Deliberate deviations

| Topic | Decision |
| --- | --- |
| Styling on mobile | The app uses React Native `StyleSheet` with shared theme tokens rather than NativeWind. It is consistent and works; converting every screen adds risk without changing what users see. |
| Application statuses | The existing values (`applied`, `viewed`, `shortlisted`, `interviewed`, `offered`, `hired`, `rejected`, `withdrawn`) cover the suggested lifecycle and add an offer stage. They stay in the API; the apps show clearer labels. |
| JWT and password libraries | `python-jose` and `passlib` are unmaintained. They are replaced by `PyJWT` and `bcrypt`; existing passwords and tokens remain valid. |
