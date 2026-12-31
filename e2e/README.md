# End-to-end tests

One story through the real API, database, employer dashboard and admin dashboard:
register, complete a profile, create a company, publish, be alerted, apply, review,
invite, report, moderate.

Needs PostgreSQL, and on the PATH the Python environment of `backend`.

```bash
createdb jobfinder_e2e
(cd ../employer-dashboard && npm ci && npm run build)
(cd ../admin-dashboard && npm ci && npm run build)
npm ci
npx playwright install chromium
npm test
```

Playwright starts the three servers on ports 8000, 3000 and 3001, or uses ones that
already run. Set `E2E_DATABASE_URL` for another database. Records are named after the
run, so the database does not need to be empty.
