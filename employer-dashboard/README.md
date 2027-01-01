# JobFinder employer dashboard

Where employers manage their companies, jobs and applicants. Next.js 16 (App
Router), TypeScript, Tailwind CSS 4, shadcn/ui, TanStack Query, React Hook Form
and Zod.

```bash
npm install
cp .env.example .env.local
npm run dev          # http://localhost:3000, needs the API on port 8000
```

| Page | Purpose |
| --- | --- |
| `/dashboard` | Numbers from the API: jobs, views, applications per day and by status |
| `/jobs`, `/jobs/new`, `/jobs/[id]/edit` | Search, post, edit, publish, close, reopen, delete drafts |
| `/applicants`, `/applicants/[id]` | Filter; read a profile, download the CV, change the status, keep notes |
| `/profile` | Company details, logo and verification request |
| `/notifications` | New applicants and news about companies and jobs |
| `/settings` | Name, phone, password, sessions, delete account |

`NEXT_PUBLIC_API_URL` (default `http://localhost:8000/api/v1`) is built into the
pages, so build again after changing it. It also decides where the Content
Security Policy in `next.config.ts` lets the pages connect to.

Tokens are kept in `localStorage`; a cookie without any secret tells
`src/proxy.ts` whether to redirect. The API authorizes every request. See
[docs/Security.md](../docs/Security.md).

Checks: `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build`, and the browser
tests in [e2e](../e2e/README.md).
