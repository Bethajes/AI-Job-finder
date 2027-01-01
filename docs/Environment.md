# Environment variables

Real values never go into git. Each folder has an example file to copy.

## API (`backend/.env`, or `.env.production` with Docker)

| Variable | Default | Meaning |
| --- | --- | --- |
| `DATABASE_URL` | required | PostgreSQL. `postgres://` addresses from hosting services work as they are. |
| `SECRET_KEY`, `JWT_SECRET_KEY` | required | Two different random values: `openssl rand -hex 32` |
| `APP_ENV` | `development` | `production` turns on rate limits, JSON logs and HSTS, and refuses unsafe settings |
| `DEBUG` | `False` | Logs SQL. Must be off in production. |
| `DATABASE_POOL_SIZE`, `DATABASE_MAX_OVERFLOW` | 20, 40 | Connections for each worker. Keep the total under the limit of your database. |
| `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS` | 30, 7 | How long tokens last |
| `CORS_ORIGINS` | localhost | JSON list of the addresses of both dashboards |
| `WEB_APP_URL` | `http://localhost:3000` | Employer dashboard. Links in emails go there. |
| `TERMS_URL`, `PRIVACY_URL`, `TERMS_VERSION` | empty | Set them together, the version as the date of the texts. From then on everybody who registers must accept them, and the apps link to them. Accounts from before are not asked. |
| `SUPPORT_EMAIL` | empty | Shown in the app, on `/help` and on `/delete-account` |
| `BLOCKED_WORDS` | `[]` | JSON list of more words that nobody may write in messages, jobs and company pages. `word*` also finds longer forms. |
| `SUPER_ADMIN_EMAILS` | `[]` | JSON list of administrators with extra rights |
| `REDIS_URL` | localhost | Shares rate limits and statistics between workers. Without Redis each worker keeps its own. |
| `RATE_LIMIT_REQUESTS`, `RATE_LIMIT_PERIOD` | 100, 60 | General limit, and its period in seconds |
| `AUTH_RATE_LIMIT_REQUESTS`, `LOGIN_RATE_LIMIT_REQUESTS`, `MESSAGE_RATE_LIMIT_REQUESTS` | 60, 10, 20 | See [Security.md](Security.md#rate-limits) |
| `ENABLE_RATE_LIMIT` | `False` | Turns limits on outside production |
| `CLIENT_IP_HEADER` | empty | `cf-connecting-ip` on Render, `x-real-ip` on Railway |
| `TRUSTED_PROXY_COUNT` | 0 | Number of proxies of your own, if you run the server yourself |
| `STATS_CACHE_TTL` | 300 | Seconds that statistics are kept |

These need an account. Without them the feature falls back as described:

| Variable | Service | Without it |
| --- | --- | --- |
| `RESEND_API_KEY`, `EMAIL_FROM` | [Resend](https://resend.com) | Emails are only logged, and in production not sent |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | [Cloudinary](https://cloudinary.com) | Files stay in `UPLOAD_DIR`. Render and Railway lose them at each deploy. |
| `FIREBASE_CREDENTIALS_JSON` or `FIREBASE_CREDENTIALS_PATH` | [Firebase](https://firebase.google.com) | No push messages |
| `SENTRY_DSN` | [Sentry](https://sentry.io) | Errors are only in the log |

In production the API logs a warning at start for the first three when they are missing.

## Dashboards (`.env.local`, or the Vercel project)

| Variable | Meaning |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | The API, with `/api/v1`. Built into the pages, so build again after a change. |

## Mobile app (`mobile-app/.env`, or EAS)

| Variable | Meaning |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | The API, with `/api/v1` |
| `EXPO_PUBLIC_EMPLOYER_APP_URL` | Where employers are sent |
| `EXPO_PUBLIC_API_TIMEOUT_MS` | Optional. Patience on slow connections, 20000 by default |
| `GOOGLE_SERVICES_JSON` | Only on EAS: a file variable with `google-services.json`, for push messages |

`NEXT_PUBLIC_` and `EXPO_PUBLIC_` values can be read by anyone who has the app. Never put a
secret there.
