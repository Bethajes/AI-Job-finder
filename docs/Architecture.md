# Architecture

A modular monolith: one API and one database, used by three apps.

```text
 Mobile app            Employer dashboard        Admin dashboard
 Expo, React Native    Next.js                   Next.js
        └───────────────────────┼───────────────────────┘
                        HTTPS, JSON, /api/v1
                                │
                             FastAPI
        ┌───────────┬───────────┼───────────┬───────────┐
   PostgreSQL     Redis     Cloudinary    Firebase     Resend
     (data)    (optional)    (files)       (push)      (email)
```

One service is enough for V1. It is simpler to run and to debug, and a change can touch jobs and
applications in one transaction. The modules inside keep a later split possible.

## The API

```text
backend/app/
├── api/v1/endpoints/   HTTP: parameters, status codes, response models
├── dependencies/       who is asking, and may they
├── services/           the rules of the product
├── repositories/       queries
├── models/ schemas/    tables, and what goes in and out
├── core/               settings, tokens, files, push, limits, logs, middleware
└── data/               suggestions for places, industries and skills
```

A request goes from route to service to repository. Routes do not query, and repositories do not decide.

**Who may do what** is decided in the API. A record is looked up together with its owner, so
that another company's data looks as if it did not exist.

**After the answer**: emails and push messages are sent in background tasks, so that a slow outside
service does not slow down an application. An email that the
provider does not take is kept and tried again for a day, except when it holds a link that opens an account.
The list of notifications is
written in the same transaction and is complete.

**Recurring work**: every ten minutes each process closes jobs whose deadline has passed and
removes old sessions, sends the emails that wait for another try, and reminds people of interviews and saved jobs,
and employers of jobs that close soon and of applicants who are still new after three days. The database
notes each reminder before it goes out, so doing it twice does no harm and no scheduler is needed. A company
hears about waiting applicants at most once a week, and only when somebody new is waiting.

**Messages** belong to an application, and the same rule decides who can read both. The apps ask for new ones
every ten seconds while a conversation is on the screen. That is simple, and enough for a few messages a day.

**Public pages** are part of the employer dashboard and need no account: all open jobs with a search (`/job`),
one job (`/job/{id}`), one company (`/company/{slug}`), `/help` and `/delete-account`. They are drawn on the
server, because Telegram, WhatsApp and search engines read them without running scripts. A job holds the data that Google's job search
asks for. `/sitemap.xml` lists the newest 1,000 open jobs and their companies, and `/robots.txt` keeps search
engines out of the dashboard. People still apply in the app.

**CVs from the profile** are PDFs that `utils/cv_pdf.py` draws from what the person wrote, and are then stored
like an uploaded file. The headings are in Amharic when most of the profile is. The font is Noto Sans Ethiopic,
which has both alphabets. A new one replaces the old one, except where an employer already received it.

**Applicants** can be put in the order of how many of their skills the job mentions, with the same rule as
recommended jobs. It is an order that the employer chooses, with the skills on the screen: nobody is hidden or
rejected by it, and applicants are not told a score.

**One step for several applicants** changes only those whose status allows it and reports the others, because a
colleague can have changed them just before. A change of status locks the application first, so two people who press
at the same time tell the applicant once. Interviews and offers are made one by one.

**Interviews** have a time and a place: an address, a phone number or a link, in one field. A change empties the
confirmation and the applicant is told. The applicant sends the time that was on the screen, so nobody confirms
a time that was changed a moment before. A reminder goes out again after a change.

**Saved searches** are compared with a job when it is first published. That is the search the other way round,
in one query over all saved searches. A test runs the same filters both ways, so a new filter needs both.
People who follow the company hear about it as well, then people whose profile it suits. Nobody is told twice.

**Search** uses PostgreSQL: full-text search with weights for title, description, requirements and place, and
trigrams for parts of words and company names. When nothing
matches, it looks for similar words, which forgives typing mistakes and other spellings.

**Files** go through `core/storage.py`, which writes to Cloudinary, or to a local folder
when no account is set. Photos and logos are public. CVs are private.

## The apps

All three use TypeScript, TanStack Query for data from the API, and React Hook Form with Zod for forms.

- The **dashboards** are separate, so that the admin one can have its own address and
  protection. They share the look and a few copied components, which is cheaper than a shared
  package at this size.
- The **mobile app** keeps the signed-in user in Zustand and tokens in the secure store of the
  phone. Public jobs are cached for reading offline. Visitors and job seekers share one stack of screens:
  signing in only swaps the screens that are for one of them, so the person is back at the job they came
  from. `useMembersOnly` guards the buttons that need an account, and queries about the person are off for
  visitors.

**Languages.** Each app has `src/i18n/`. The English text is the key: write `t('Save job')` and add
`'Save job'` to `am.ts`. TypeScript refuses a text without Amharic. Messages, places and industries
from the API are looked up in `serverTexts.ts`; what is missing there stays in English.

The apps save the choice as `language` of the user. The API writes emails and notifications in it,
with the texts of `app/utils/translations.py`. A test fails when one has no Amharic.

## Recommended jobs

`GET /jobs/recommended` compares open jobs with the profile by fixed rules, without AI. A job must
mention a skill or the profession. The rules are in `recommendation_repository.py`:

| Reason | Points |
| --- | --- |
| Skills that the job mentions | 10 each, up to 40 |
| The profession is mentioned | 25 |
| Same city, or remote | 20, or 10 for the same region |
| The level fits the years of experience | 15, or 5 for a level next to it |

The years are 0 to 1 for entry level, 2 to 4 for mid level, 5 to 9 for senior and 10 or more for lead.
Words must be the same: "Excel" does not find "spreadsheets". The app shows the reasons, not the points.

## Decisions

| Topic | Decision | Reason |
| --- | --- | --- |
| Tokens | Short access token, and a refresh token that works once, tied to a session row | Signing out works at once, and a stolen token is noticed |
| Libraries for tokens and passwords | PyJWT and bcrypt | python-jose and passlib are no longer maintained |
| Application statuses | `applied`, `viewed`, `shortlisted`, `interviewed`, `offered`, `hired`, `rejected`, `withdrawn` | They existed and cover the process. The apps show friendlier names. |
| Styles in the mobile app | `StyleSheet` with shared design tokens, not NativeWind | Already consistent. A rewrite would not change what people see. |
| Redis | Optional | One process can count alone. Several need Redis to count together. |
| Hosting | Render or Railway, Vercel, Expo EAS | See [DEPLOYMENT.md](../DEPLOYMENT.md) |

Discuss before changing one of these, adding a service, or replacing REST or PostgreSQL.
