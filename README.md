# JobFinder

A job platform for the Ethiopian market. Job seekers search and apply in a mobile app,
employers hire from a web dashboard, and administrators keep the platform honest from
another.

| Folder | What it is | Built with |
| --- | --- | --- |
| [`backend/`](backend/README.md) | REST API | FastAPI, SQLAlchemy, Alembic, PostgreSQL |
| [`mobile-app/`](mobile-app/README.md) | App for job seekers | Expo, React Native, TypeScript |
| [`employer-dashboard/`](employer-dashboard/README.md) | Web app for employers | Next.js, Tailwind CSS, shadcn/ui |
| [`admin-dashboard/`](admin-dashboard/README.md) | Web app for administrators | Next.js, Tailwind CSS, shadcn/ui |
| [`e2e/`](e2e/README.md) | One test through all of them | Playwright |
| [`store/`](store/README.md) | Texts and pictures for the app stores | Playwright |

## Run it

With Docker and Node.js 22:

```bash
cd backend && docker compose up --build                                         # API on :8000
cd employer-dashboard && npm install && cp .env.example .env.local && npm run dev   # :3000
cd admin-dashboard && npm install && cp .env.example .env.local && npm run dev      # :3001
cd mobile-app && npm install && cp .env.example .env && npx expo start
```

[docs/Installation.md](docs/Installation.md) has the details, a way without Docker, and how
to make the first administrator.

## Documentation

- [Installation](docs/Installation.md) and [environment variables](docs/Environment.md)
- [What the product does](docs/PRD.md) and [what comes next](docs/Roadmap.md)
- [Architecture](docs/Architecture.md), [database](docs/Database.md), [API](docs/API.md)
- [Security](docs/Security.md), [testing](docs/Testing.md), [deployment](DEPLOYMENT.md)
- [How to contribute](CONTRIBUTING.md)
- [Audit of the starting point](docs/Audit.md)
