# Installation

You need Node.js 22, and either Docker or Python 3.12 with PostgreSQL 16.

## 1. The API

With Docker (PostgreSQL and Redis included, migrations run by themselves):

```bash
cd backend
docker compose up --build
```

Without Docker:

```bash
createdb jobfinder
cd backend
cp .env.example .env              # set DATABASE_URL, SECRET_KEY and JWT_SECRET_KEY
python3.12 -m venv .venv
. .venv/bin/activate
pip install -r requirements-dev.txt
alembic upgrade head
uvicorn app.main:app --reload
```

The database user must be allowed to create the `pg_trgm` extension, or somebody creates it
once: `psql jobfinder -c "CREATE EXTENSION pg_trgm"`. Redis is optional.

Check http://localhost:8000/api/v1/health/ready. All endpoints are at
http://localhost:8000/docs.

## 2. The first administrator

```bash
python scripts/create_admin.py you@example.com First Last                        # asks for a password
docker compose exec backend python scripts/create_admin.py you@example.com First Last  # with Docker
```

Add the address to `SUPER_ADMIN_EMAILS` to manage other administrators and to delete for good.

## 3. Something to look at

```bash
python scripts/demo_data.py                 # asks for a password for the accounts
python scripts/demo_data.py --language am   # the same with Amharic texts
```

This makes four invented companies, eight jobs, and a job seeker with a CV, two applications and
messages. It prints the email addresses to sign in with. Running it again replaces them.

On a test copy on the internet, add `--test-copy`. Never run it on the real service.

## 4. The dashboards

```bash
cd employer-dashboard && npm install && cp .env.example .env.local && npm run dev   # http://localhost:3000
cd admin-dashboard && npm install && cp .env.example .env.local && npm run dev      # http://localhost:3001
```

## 5. The mobile app

```bash
cd mobile-app && npm install && cp .env.example .env && npx expo start
```

On an emulator or a phone, `localhost` is the device itself. The
[mobile README](../mobile-app/README.md) says which address to use.

## Without outside accounts

Everything works on your computer without any account. Emails are written to the log of the API,
including their links. Files are kept in `backend/uploads`. Push messages are off, and the list
of notifications in the apps still works.
