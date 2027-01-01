# End-to-end tests

One story through the real API, database, employer dashboard, admin dashboard and the
web build of the mobile app:
register, complete a profile, create a company, publish, be alerted, apply, review,
invite, report, moderate.

Needs PostgreSQL, and on the PATH the Python environment of `backend`.

```bash
createdb jobfinder_e2e
(cd ../employer-dashboard && npm ci && npm run build)
(cd ../admin-dashboard && npm ci && npm run build)
(cd ../mobile-app && npm ci && npx expo export --platform web)
npm ci
npx playwright install chromium
npm test
```

Playwright starts the servers on ports 8000, 3000, 3001 and 8081, or uses ones that
already run. Set `E2E_DATABASE_URL` for another database. Records are named after the
run, so the database does not need to be empty.
