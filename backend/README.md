# JobFinder API

FastAPI, SQLAlchemy 2 (async), Alembic, Pydantic and PostgreSQL.
[docs/Installation.md](../docs/Installation.md) says how to start it, and
[docs/Architecture.md](../docs/Architecture.md) how it is organised.

## Adding something

1. `models/`: the table, then a migration ([how](../docs/Database.md#changing-the-schema))
2. `schemas/`: what goes in and what comes out. Never return a model directly.
3. `repositories/`: the queries, filtered by owner where there is one
4. `services/`: the rules, and the commit. Raise the exceptions from `core/exceptions.py`.
5. `api/v1/endpoints/`: the route, with its role dependency, and a line in `docs/API.md`
6. `tests/`: the normal case, no token, the wrong role, somebody else's record, and wrong input

## Commands

```bash
uvicorn app.main:app --reload     # http://localhost:8000/docs
pytest -n auto                    # makes its own *_test databases
ruff check .
alembic upgrade head
python scripts/create_admin.py you@example.com First Last
```

## Good to know

- Without a Resend key, emails are written to the log together with their links.
- Without Cloudinary, files are written to `uploads/`.
- Send slow work to `BackgroundTasks`, and call outside libraries that block in a thread.
- Do not log bodies, tokens or email addresses.
