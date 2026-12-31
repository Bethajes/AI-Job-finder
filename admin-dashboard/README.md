# JobFinder admin dashboard

For JobFinder's own team. The same stack as the employer dashboard, as a separate
app so that it can live on its own address and be restricted there.

```bash
npm install
cp .env.example .env.local
npm run dev          # http://localhost:3001, needs the API on port 8000
```

Make an administrator on the server, never through the API:

```bash
cd ../backend && python scripts/create_admin.py you@example.com
```

| Page | Purpose |
| --- | --- |
| `/` | What needs attention, and platform numbers |
| `/reports` | Jobs that users reported: take down, resolve, dismiss |
| `/companies` | Verify, reject, suspend, lift a suspension |
| `/jobs` | Review, take down, reject, approve, feature, delete |
| `/users` | Suspend, change role, mark email as verified, delete |
| `/applications` | Follow the process, without CVs, letters or notes |
| `/analytics` | Activity, popular jobs, breakdowns |
| `/audit-log` | Every change an administrator made |
| `/settings` | Name, phone, password, sessions |

Changing another administrator and deleting for good need an address listed in
the API's `SUPER_ADMIN_EMAILS`.

`src/components/ui` and a few small shared components are copies of those in
`employer-dashboard`. The two apps deploy separately and need no shared package yet.

Checks: `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build`, and the browser
tests in [e2e](../e2e/README.md).
