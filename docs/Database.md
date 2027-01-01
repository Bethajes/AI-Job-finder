# Database

PostgreSQL 16 with the `pg_trgm` extension, through async SQLAlchemy 2 and `asyncpg`. Models are
in `backend/app/models`, and every change to them is an Alembic migration.

```text
users ─┬─ 1:1 job_seeker_profiles
       ├─ 1:N resumes ──────────────┐
       ├─ 1:N companies ─ 1:N jobs ─┴─ 1:N applications ─ 1:N application_status_changes,
       │                                                              application_messages
       ├─ 1:N applications, saved_jobs, job_reports      (each also belongs to a job)
       ├─ 1:N saved_searches
       ├─ N:M companies, through company_follows
       ├─ 1:N auth_sessions, notifications, device_tokens
       └─ 1:N admin_logs             (kept when the administrator is deleted)
```

| Table | Holds | Worth knowing |
| --- | --- | --- |
| `users` | Account, role, notification settings | Emails are stored in lower case (check constraint). Phones are normalised to `+251…` and unique. |
| `auth_sessions` | One row for each sign-in | Signing out ends the row, and with it its tokens |
| `job_seeker_profiles` | Summary, skills, languages, education, experience | Completeness is calculated when it is saved |
| `resumes` | CV files and where they are | One default for each person, and one made from the profile. A CV that was sent is kept for its application after it is removed. |
| `companies` | Details, verification, suspension | |
| `company_members` | People who work for a company besides its owner | One row per person and company |
| `company_invitations` | Open invitations, by email address | One per address and company |
| `jobs` | Everything about a job | `search_vector` is kept up to date for full-text search, also in Amharic |
| `applications` | Letter, CV, a copy of the questions with the answers, status, private notes, and the time, place and confirmation of an interview | A partial unique index allows one active application for each person and job |
| `application_status_changes` | The history that the applicant sees | |
| `application_messages` | What the two sides write to each other | `read_at` is for the whole other side. Removed messages keep their text for administrators. Goes with the application. |
| `message_reports` | Reported messages | One for each message |
| `message_blocks` | One side that wants no more messages from the other | For a person and a company, so for all applications between them. Each side has its own. |
| `saved_jobs`, `job_reports` | | One for each person and job |
| `saved_searches` | The filters of a search | Compared with each job when it is first published |
| `company_follows` | Who wants to hear about the new jobs of a company | One row per person and company |
| `notifications`, `device_tokens` | The list in the apps, and phones for push messages | |
| `unsent_emails` | Emails waiting for another try, for a day | Never holds links that open an account |
| `admin_logs` | What administrators changed, from which address | |

Ids are UUIDs, and times are stored with their time zone. Deleting a user or a company deletes
what belongs to it. Lists are indexed for the way they are filtered and sorted. Names and titles have trigram
indexes for searching inside words.

## Changing the schema

```bash
cd backend
alembic revision --autogenerate -m "what changes"
# read the file: autogenerate misses data, check constraints and some indexes
alembic upgrade head && alembic check
alembic downgrade -1 && alembic upgrade head
```

- Add columns as nullable or with a server default, and fill them in the same migration.
- Never edit a migration that was merged. CI runs all of them up, down and up again.
- Take a backup before migrating production. A downgrade drops what the migration added.
- The previous version of the API keeps running while a migration runs. Remove a column only in
  a release after the one that stopped using it.
