# Deployment

| Part | Where | Configuration |
| --- | --- | --- |
| API | Render or Railway, or your own server with Docker | `render.yaml`, `backend/railway.json`, `docker-compose.prod.yml` |
| Database | Managed PostgreSQL 16 of the same service, or Neon | |
| Two dashboards | Two Vercel projects | |
| Mobile app | Expo EAS, then the stores | `mobile-app/eas.json` |

Nothing here has been deployed yet. The files follow the providers' documentation of December
2026, and the first run may show something to adjust. Start with a staging copy.
[docs/Environment.md](docs/Environment.md) explains every variable.

## 1. Accounts

| Account | Needed for | Get |
| --- | --- | --- |
| Resend, with your domain confirmed | Confirming addresses and resetting passwords | API key |
| Cloudinary | Photos, logos and CVs. Without it Render and Railway lose them at each deploy. | Cloud name, key, secret |
| Firebase, with an Android app `com.jobfinder.mobile` | Push messages (optional) | Service account key, `google-services.json` |
| Sentry | Hearing about errors (optional) | DSN |

> The first commit of this repository contained two secret keys. Never use them. If something
> that is running uses them, replace them now.

## 2. The API

### Render

1. **New > Blueprint**, choose the repository and the branch with `render.yaml`.
2. Fill in the values it asks for. `CORS_ORIGINS` and `SUPER_ADMIN_EMAILS` are JSON lists. The
   addresses of the dashboards can follow later.
3. Apply. It creates the API, a database and a cache, migrates, and waits for
   `/api/v1/health/ready`. This uses paid plans: check the prices that Render shows.

Later deploys are started by hand (`autoDeployTrigger: "off"`).

### Railway

1. Create a project with PostgreSQL and Redis, and a service from the repository.
2. Set the root directory of the service to `/backend`, and the config file to `/backend/railway.json`.
3. Set the variables of `.env.production.example`, with `APP_ENV=production`,
   `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `REDIS_URL=${{Redis.REDIS_URL}}` and
   `CLIENT_IP_HEADER=x-real-ip`. `DB_*` and `TRUSTED_PROXY_COUNT` are not needed.

### Your own server

```bash
cp .env.production.example .env.production      # fill it in
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

PostgreSQL and Redis are included, and migrations run at each start. The API listens on
`127.0.0.1:8000` only. Put Caddy in front of it, which gets the certificate by itself:

```text
api.example.com {
    reverse_proxy 127.0.0.1:8000
}
```

### Neon or another database

Paste its **direct** address, not the pooled one: the API has its own pool, and prepared
statements can fail behind PgBouncer. `sslmode` in the address is understood.

### The first administrator

In the shell of the service (on your own server after
`docker compose -f docker-compose.prod.yml --env-file .env.production exec api`):

```bash
python scripts/create_admin.py you@example.com First Last
```

## 3. The dashboards

Import the repository into Vercel twice:

| | Employer | Admin |
| --- | --- | --- |
| Root directory | `employer-dashboard` | `admin-dashboard` |
| `NEXT_PUBLIC_API_URL` | `https://api.example.com/api/v1` | the same |

Then put both addresses in `CORS_ORIGINS` of the API, the employer one in `WEB_APP_URL`, and
restart it. The build stops when `NEXT_PUBLIC_API_URL` is missing. Preview deployments have
addresses of their own that CORS refuses, unless you add them.

## 4. The mobile app

```bash
cd mobile-app
npx eas-cli@latest login
npx eas-cli@latest init
```

`init` connects the app to your account. It cannot edit `app.config.js`, so put the project id
that it prints into `app.json`, as `"extra": { "eas": { "projectId": "…" } }`.

On expo.dev, set `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_EMPLOYER_APP_URL` for the preview and
production environments, and `GOOGLE_SERVICES_JSON` as a file.

```bash
npx eas-cli@latest build --profile preview --platform android      # an APK to try
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --profile production --platform android  # internal test track
```

What the stores ask for, checked on 2027-01-01. Google Play:
[account deletion](https://support.google.com/googleplay/android-developer/answer/13327111) and
[messages between people](https://support.google.com/googleplay/android-developer/answer/9876937). Apple:
[review guidelines](https://developer.apple.com/app-store/review/guidelines/) 1.2, 1.5, 2.1 and 5.1.1.

| Asked for | State |
| --- | --- |
| Deleting an account in the app, and for Google also on the web | Done: `https://<employer dashboard>/delete-account` |
| Reporting and blocking in the messages | Done |
| A filter for insulting texts | Done, in English. Add Amharic words with `BLOCKED_WORDS`. |
| Terms that people accept, and a privacy policy that the app links to | **The texts are missing.** Somebody who knows Ethiopian law must write them. Then set `TERMS_URL`, `PRIVACY_URL` and `TERMS_VERSION`. |
| An address where people reach you | Set `SUPPORT_EMAIL`, and read what arrives there |
| A test account for the reviewers | Make one on the real server, and give it to the store |
| Texts, pictures and answers about data | Done, in [store/](store/README.md) |
| A closed test with 12 people for 14 days, for new personal accounts on Google Play | Find the people early |

## 5. After each deploy

- `https://api.example.com/api/v1/health/ready` answers `{"status":"ok"}`.
- The log has no `Not configured` line that you did not expect.
- Before a launch, go through [docs/QA-CHECKLIST.md](docs/QA-CHECKLIST.md).

**Going back**: redeploy the previous version. New migrations must be written so that the previous
version keeps working. Undo one with `alembic downgrade -1` only if you must, after a
backup, because it drops what the migration added.

**The upgrade to this version** signs everyone out once, because sessions are now kept in the
database.

## 6. Running it

- **Watch** `/api/v1/health/ready` from outside, every minute.
- **Logs** are JSON. Every answer has an `X-Request-ID` that finds its line.
- **Backups**: turn on the daily backups of the managed database. On your own server:

  ```bash
  docker compose -f docker-compose.prod.yml --env-file .env.production exec -T db \
    sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > db-$(date +%F).sql.gz
  ```

  Also copy the `uploads` volume when Cloudinary is not used. Try a restore before you need one.

  ```bash
  docker compose -f docker-compose.prod.yml --env-file .env.production exec -T db \
    sh -c 'createdb -U "$POSTGRES_USER" restored'
  gunzip -c db-2026-12-31.sql.gz | docker compose -f docker-compose.prod.yml --env-file .env.production \
    exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" restored'
  ```
- **Changing a secret**: a new `JWT_SECRET_KEY` signs everyone out, and nothing else happens.
- **Growing**: start more workers or instances. Redis must be set, so that they count limits together.
