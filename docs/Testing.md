# Testing

| Part | Command | What it covers |
| --- | --- | --- |
| API | `cd backend && pytest -n auto` | Every endpoint against a real PostgreSQL: roles, ownership, workflows, sessions, files, limits, settings |
| Dashboards | `npm test` in each | Session renewal, redirects, form rules, dialogs that change something |
| Mobile app | `cd mobile-app && npm test` | Forms, session, formatting, components |
| Everything together | `cd e2e && npm test` | One hiring story, in a browser. See [its README](../e2e/README.md). |

The API tests create and empty their own `*_test` databases on the server in `DATABASE_URL`,
never the database itself. Rate limits are off, except in the tests about them.

CI (`.github/workflows/ci.yml`) runs all of it for each pull request, together with linting, type
checks, production builds, migrations up and down, and a start of the Docker image.

While you work, run only what you touch: `pytest tests/test_jobs.py -k publish`, or
`npx vitest src/__tests__/api.test.ts`.

What needs a person, a phone or a real account is in [QA-CHECKLIST.md](QA-CHECKLIST.md).
