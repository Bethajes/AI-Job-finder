# JobFinder

A modern job-finding platform built for the Ethiopian market.

**Status:** V1 in development. See the [roadmap](docs/Roadmap.md) and the [implementation audit](docs/Audit.md).

- **Backend:** FastAPI modular monolith — see [`backend/README.md`](backend/README.md)
- **Mobile:** React Native + Expo (`mobile-app/`)
- **Employer Dashboard:** Next.js (`employer-dashboard/`)
- **Admin Dashboard:** served by the Next.js app at `/admin` (role-gated)
- **Docs:** [`docs/`](docs/)
- **Deployment:** [`DEPLOYMENT.md`](DEPLOYMENT.md) · QA checklist: [`docs/QA-CHECKLIST.md`](docs/QA-CHECKLIST.md)

## Quick Start (backend)

```bash
cd backend
cp .env.example .env   # then fill in real values
python -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/alembic upgrade head
.venv/bin/uvicorn app.main:app --reload
```

Or start the API with PostgreSQL and Redis in Docker:

```bash
cd backend && docker compose up --build
```

Run the tests (they create and use their own `*_test` databases):

```bash
cd backend && .venv/bin/pytest -n auto
```

- API docs (Swagger): http://localhost:8000/docs
- Health check: http://localhost:8000/api/v1/health

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md).
