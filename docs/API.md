# API

Base address: `/api/v1`. While developing, `/docs` describes every field and lets you try it.
Production does not serve it.

## Conventions

- Send `Authorization: Bearer <access token>`. It lasts 30 minutes. After a 401, call
  `/auth/refresh` once with the refresh token, keep both new tokens, and repeat the request.
- Bodies are JSON, except for files, which are form data. Times are ISO 8601 with a time zone.
- Lists take `page` (from 1) and `limit` (up to 100), and answer with the items and a total.
- Errors look like `{"detail": "…"}` and can be shown to people. For 422, `detail` is a list
  with the field in `loc` and the message in `msg`.

| Status | Meaning |
| --- | --- |
| 400 | Not possible now, such as skipping a step of an application |
| 401 | Not signed in, or the session is over |
| 403 | Signed in with the wrong role |
| 404 | Does not exist, or belongs to somebody else |
| 409 | Exists already, such as a second application |
| 413, 422 | Too large; or a field is missing or wrong, or a message, job or company page holds insults |
| 429 | Too many requests. `Retry-After` says how long to wait. |

An application moves from `applied` to `viewed`, `shortlisted`, `interviewed`, `offered` and
`hired`, one step at a time. The employer can reject it, and the applicant withdraw it, before it is hired.

Who: – is anyone, "any" is every signed-in user.

## Accounts

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | – | Create a job seeker or employer. Nobody can register as an administrator. `language` (`en` or `am`) is for emails and notifications. `accepts_terms` must be true once `GET /meta/about` names terms. |
| POST | `/auth/login` | – | An access and a refresh token |
| POST | `/auth/refresh` | – | Swap the refresh token for a new pair. Each works once. |
| POST | `/auth/logout` | any | End this session |
| POST | `/auth/logout-all` | any | End every session |
| GET | `/auth/me` | any | The signed-in user |
| POST | `/auth/verify-email` | – | Confirm an address with the emailed token |
| POST | `/auth/resend-verification` | any | Send that email again |
| POST | `/auth/forgot-password` | – | Email a reset link. The answer is the same for unknown addresses. |
| POST | `/auth/reset-password` | – | Set a new password and end every session |
| GET | `/users/me` | any | Own account |
| GET | `/users/me/data` | any | Everything that is kept about the user, with their CVs, as a ZIP file |
| DELETE | `/users/me` | any | Delete the account for good. Needs the password. |
| PATCH | `/users/me` | any | Change name, phone or `language` |
| POST | `/users/me/change-password` | any | Ends the other sessions |
| GET | `/users/me/notification-preferences` | any | What to be told about |
| PUT | `/users/me/notification-preferences` | any | Change some of them |

## Job seekers

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/profiles/me/job-seeker` | seeker | Own profile |
| PUT | `/profiles/me/job-seeker` | seeker | Save it. Only the fields that are sent change. |
| GET | `/profiles/me/job-seeker/completeness` | seeker | Percentage, and what is missing |
| POST | `/profiles/me/job-seeker/photo` | seeker | JPEG, PNG or WebP, up to 5 MB, as `file` |
| DELETE | `/profiles/me/job-seeker/photo` | seeker | Remove it |
| GET | `/profiles/me/resumes` | seeker | Own CVs |
| POST | `/profiles/me/resumes` | seeker | PDF or Word, up to 5 MB, as `file`. The first becomes the default. |
| POST | `/profiles/me/resumes/from-profile` | seeker | Make a PDF from the profile. It replaces the one made before. |
| GET | `/profiles/me/resumes/{resume_id}/file` | seeker | Download one |
| POST | `/profiles/me/resumes/{resume_id}/default` | seeker | Make it the default |
| DELETE | `/profiles/me/resumes/{resume_id}` | seeker | Remove it. Employers who received it keep it. |
| GET | `/saved-jobs/me` | any | Saved jobs. Filters: `page`, `limit` |
| POST | `/saved-jobs/{job_id}` | any | Save |
| DELETE | `/saved-jobs/{job_id}` | any | Remove |
| GET | `/saved-searches` | seeker | Searches whose new jobs the person hears about |
| POST | `/saved-searches` | seeker | Save one, up to 10. At least one of `q`, `company`, `location`, `industry`, `employment_type`, `experience_level`, `education_level`, `work_arrangement`, `salary_min`, `salary_max` |
| DELETE | `/saved-searches/{search_id}` | seeker | Remove |

## Companies

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/companies/me` | employer | Companies the user owns or works for |
| POST | `/companies` | employer | Create one |
| GET | `/companies` | – | Search companies. Filters: `q`, `industry`, `city`, `verified`, `page`, `limit` |
| GET | `/companies/me/{company_id}` | employer | One of them, with its verification |
| PATCH | `/companies/me/{company_id}` | employer | Change it |
| GET | `/companies/me/{company_id}/completeness` | employer | Percentage, and what is missing |
| PUT | `/companies/me/{company_id}/logo` | employer | JPEG, PNG or WebP, up to 5 MB, as `file` |
| DELETE | `/companies/me/{company_id}/logo` | employer | Remove it |
| POST | `/companies/me/{company_id}/verification` | owner | Ask an administrator to confirm the company |
| GET | `/companies/me/{company_id}/team` | employer | Owner, members and, for the owner, open invitations |
| POST | `/companies/me/{company_id}/invitations` | owner | Invite an email address, or renew its invitation |
| DELETE | `/companies/me/{company_id}/invitations/{invitation_id}` | owner | Cancel it |
| DELETE | `/companies/me/{company_id}/members/{user_id}` | employer | The owner removes anyone, members can leave |
| GET | `/companies/invitations` | employer | Invitations to the user's confirmed email address |
| POST | `/companies/invitations/{invitation_id}/accept` | employer | Join the company |
| POST | `/companies/invitations/{invitation_id}/decline` | employer | Refuse |
| GET | `/companies/followed` | seeker | Companies the user follows, with their number of open jobs |
| PUT | `/companies/{company_id}/follow` | seeker | Hear about its new jobs. Up to 100 companies |
| DELETE | `/companies/{company_id}/follow` | seeker | Stop following |
| GET | `/companies/{slug}` | – | Public page |

## Jobs

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/jobs` | – | Older list, kept for existing clients. Use `/jobs/search`. Filters: `page`, `page_size`, `company_id`, `status`, `employment_type`, `experience_level`, `location`, `category`, `is_remote`, `search` |
| POST | `/jobs` | employer | Create a draft |
| GET | `/jobs/search` | – | Search open jobs. Without `q`, the newest come first. `is_similar` marks results that only resemble `q`. Filters: `q`, `title`, `company`, `company_id`, `employment_type`, `experience_level`, `education_level`, `work_arrangement`, `industry`, `category`, `location`, `salary_min`, `salary_max`, `currency`, `is_remote`, `is_featured`, `days_ago`, `sort_by`, `sort_order`, `page`, `limit` |
| GET | `/jobs/recommended` | job seeker | Open jobs that fit the profile, best first, with the reasons in `match`. `needs_profile` is true without a profession or skills. Filters: `page`, `limit` |
| GET | `/jobs/mine` | employer | Own jobs in every status. Filters: `company_id`, `status`, `q`, `page`, `limit` |
| GET | `/jobs/{job_id}` | – | One job. Only its employer sees drafts and closed jobs. Filters: `include_related` |
| PUT | `/jobs/{job_id}` | employer | Change the fields that are sent |
| DELETE | `/jobs/{job_id}` | employer | Delete a draft. A job that was public is closed instead. |
| POST | `/jobs/{job_id}/report` | any | Report a problem, once for each job |
| PATCH | `/jobs/{job_id}/close` | employer | Stop applications |
| PATCH | `/jobs/{job_id}/publish` | employer | Publish, or open again |

## Applications

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| POST | `/applications` | seeker | Form data: `job_id`, `cover_letter`, and `resume` (a file) or `resume_id`. With neither, the default CV. When the job has `questions`, also `answers`: JSON with a `question` and an `answer` for each. 409 when the questions have changed. |
| GET | `/applications/me` | seeker | Own applications. Filters: `page`, `limit`, `status`, `applied_from`, `applied_to`, `job_title` |
| GET | `/applications/company` | employer | Applications to own jobs. Filters: `page`, `limit`, `company_id`, `job_id`, `status`, `applicant` (name or email), `search` (name, email or profile), `city`, `min_experience`, `applied_from`, `applied_to`, `upcoming_interviews`, `sort_by` (`applied_at`, `status`, `matching_skills`, `interview_date`), `sort_order` |
| GET | `/applications/company/export` | employer | The same list as an Excel file, up to 5,000 rows. Filters: `job_id`, `status`, `search`, `city`, `min_experience`, `sort_by` |
| GET | `/applications/me/summary` | seeker | Own numbers |
| GET | `/applications/company/statistics` | employer | Numbers for the dashboard. Filters: `company_id` |
| GET | `/applications/{application_id}` | its two sides | Details, history and `next_statuses` |
| GET | `/applications/{application_id}/resume` | its two sides | The CV that was sent |
| PATCH | `/applications/{application_id}/status` | employer | Move to one of `next_statuses`. With `interviewed`, also `interview_date` and `interview_place` if they are known |
| PUT | `/applications/{application_id}/interview` | employer | Set or change `interview_date` and `interview_place`. The applicant is told, and must confirm again |
| POST | `/applications/{application_id}/interview/confirm` | seeker | The applicant will come. Send the `interview_date` that was on the screen: 409 means that it has changed |
| PATCH | `/applications/status` | employer | Move up to 100 `application_ids` to `viewed`, `shortlisted` or `rejected`. Returns the ids that `changed` and those `skipped` because their status does not allow it |
| PATCH | `/applications/{application_id}/notes` | employer | Private notes |
| PATCH | `/applications/{application_id}/withdraw` | seeker | Withdraw |
| GET | `/applications/{application_id}/messages` | its two sides | The conversation, newest first. `can_write` is false after a rejection, a withdrawal or a block. `is_blocked` tells whether your side blocked the other. Filters: `page`, `limit` |
| POST | `/applications/{application_id}/messages` | its two sides | Send `body`, up to 2,000 characters |
| POST | `/applications/{application_id}/messages/read` | its two sides | The messages of the other side were seen |
| PUT | `/applications/{application_id}/messages/block` | its two sides | No more messages between this person and this company, in any application |
| DELETE | `/applications/{application_id}/messages/block` | its two sides | Take back the block of your own side |
| POST | `/applications/{application_id}/messages/{message_id}/report` | its two sides | Report a message of the other side, once |

`unread_messages` in the lists and details counts what your side has not seen yet.

## Notifications

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/notifications` | any | Newest first. Filters: `unread_only`, `page`, `limit` |
| POST | `/notifications/read-all` | any | Mark all as read |
| POST | `/notifications/{notification_id}/read` | any | Mark one as read |
| POST | `/device-tokens` | any | Register a phone for push messages |
| DELETE | `/device-tokens` | any | Remove it |

## Administration

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/admin/users` | admin | Search users. Filters: `page`, `limit`, `search`, `role`, `is_active`, `is_verified`, `sort_by`, `sort_order` |
| GET | `/admin/users/{user_id}` | admin | One user |
| PATCH | `/admin/users/{user_id}` | admin | Role, suspension, verification |
| DELETE | `/admin/users/{user_id}` | admin | Suspend, or with `hard=true` delete for good (super administrators) |
| POST | `/admin/users/{user_id}/verify` | admin | Mark the email address as confirmed |
| GET | `/admin/companies` | admin | Search companies. Filters: `page`, `limit`, `search`, `verification_status`, `created_from`, `created_to` |
| GET | `/admin/companies/{company_id}` | admin | One company |
| DELETE | `/admin/companies/{company_id}` | admin | Suspend, or with `hard=true` delete for good (super administrators) |
| PATCH | `/admin/companies/{company_id}/verify` | admin | Verify or reject |
| POST | `/admin/companies/{company_id}/reactivate` | admin | End a suspension |
| GET | `/admin/jobs` | admin | Search jobs. Filters: `page`, `limit`, `status`, `company_id`, `flagged_only`, `hidden_only`, `search`, `created_from`, `created_to` |
| GET | `/admin/jobs/{job_id}` | admin | One job |
| DELETE | `/admin/jobs/{job_id}` | admin | Delete for good |
| PATCH | `/admin/jobs/{job_id}/moderate` | admin | Approve, reject, flag, hide or feature |
| GET | `/admin/stats` | admin | Totals |
| GET | `/admin/stats/users` | admin | Users over time |
| GET | `/admin/stats/jobs` | admin | Jobs over time |
| GET | `/admin/reports/user-activity` | admin | Activity |
| GET | `/admin/reports/job-performance` | admin | Popular jobs |
| GET | `/admin/audit-logs` | admin | What administrators changed. Filters: `page`, `limit`, `admin_id`, `action_type`, `resource_type`, `resource_id`, `start_date`, `end_date` |
| GET | `/admin/job-reports` | admin | Reported jobs. Filters: `status`, `page`, `limit` |
| PATCH | `/admin/job-reports/{report_id}` | admin | Resolve or dismiss a report |
| GET | `/admin/message-reports` | admin | Reported messages, without the rest of the conversation. Filters: `status`, `page`, `limit` |
| PATCH | `/admin/message-reports/{report_id}` | admin | Resolve or dismiss a report. `remove_message` takes the text away from both sides. |
| GET | `/admin/applications` | admin | Follow applications, without personal documents. Filters: `status`, `search`, `page`, `limit` |

## Other

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/files/images/{folder}/{name}` | – | Photos and logos without Cloudinary |
| GET | `/meta/reference` | – | Suggestions: regions, cities, industries, skills |
| GET | `/meta/about` | – | `terms_url`, `privacy_url` and `support_email`, each empty until it is set |
| GET | `/health` | – | The process runs |
| GET | `/health/ready` | – | The database answers too |
