# Release check: V1 and V2

Date: 31 December 2026. The criteria of V1 are those of the project brief. V2 is the list of features in
[Roadmap.md](Roadmap.md).

**Result: the code of V1 and V2 is complete, and can go to staging. It is not yet proven ready for the
public**, because the outside services, the hosting and physical phones need accounts and devices that were
not available. [QA-CHECKLIST.md](QA-CHECKLIST.md) is what remains.

| Criterion | Result | Shown by |
| --- | --- | --- |
| Authentication works | Yes | API tests, end-to-end test |
| Roles have the correct permissions | Yes | `test_access.py` calls every endpoint without a token, and the restricted ones with the wrong role |
| Job seeker and company profiles work | Yes | API tests, end-to-end test |
| Employers publish and manage jobs | Yes | API tests, end-to-end test |
| Job seekers search, filter, save and apply | Yes | API tests, end-to-end test |
| Employers manage applications, statuses work | Yes | API tests, end-to-end test |
| Admin dashboard is functional | Yes | API tests, end-to-end test |
| All apps use the real API | Yes | End-to-end test; no mock data in the sources |
| Migrations work | Yes | CI runs them up, down and up; also tried with data from before V1 |
| File upload and access are secure | Yes, on local storage | API tests. Not tried with a real Cloudinary account. |
| Notifications work, or blockers are documented | In the apps: yes. Email and Android push: written, not tried with real accounts. iPhone push: not built. | API tests |
| Security checks are completed | Yes | [Security.md](Security.md) |
| Automated tests pass | Yes | CI |
| Critical journeys pass end to end | Yes | The mobile part runs as its web build, not on a phone |
| Production builds succeed | Web: yes. Mobile: the Android bundle builds; no store build was made, which needs an Expo account. | CI |
| Docker works | Yes | CI starts the development and the production setup |
| GitHub Actions work | Yes | |
| Documentation is updated | Yes | |
| No critical blocking bug is known | None known | |
| Deployment instructions are verified | Own server: yes, including a restored backup. Render, Railway, Vercel, EAS: no. | CI |

## V2

| Checked | Result |
| --- | --- |
| Every feature in the roadmap works against the real API | Yes. Each has API tests, and the end-to-end test uses most of them. |
| Roles and ownership for every new endpoint | Yes: `test_access.py` finds new endpoints by itself |
| Both languages are complete | Yes: a missing text fails the build. A native speaker has not read the Amharic. |
| Known problems in packages | See [Security.md](Security.md#dependencies) |
| People can take their data with them, and delete their account | Yes, in the apps. Deleting also works on the web |
| Speed with much data | See below |

**Speed**, measured on 31 December 2026 inside the API, without a network, on the development machine with
20,000 jobs, 20,000 job seekers, 100,000 applications and one employer with 5,000 applicants:

| What | Time |
| --- | --- |
| Newest jobs, a job, a company | under 50 ms |
| Search by words; with a typing mistake | 45 ms; 160 ms |
| Recommended jobs | 80 ms |
| Applicants of one employer; searched; in the order of matching skills | 55 ms; 210 ms; 300 ms |
| The same 5,000 applicants as an Excel file | 0.9 s |
| Every page of the administrators | under 160 ms |
| 30 visitors at once, one process | 135 answers a second, 19 of 20 within 330 ms |

A small hosted server is slower than this machine. Measure again on staging.

## Known limits

- Two secret keys are in the history of this public repository. They must never be used.
- New messages show within 10 seconds while a conversation is open, because the apps ask for them. There is
  no live connection. Several messages in a row are announced once an hour until they are read.
- Employers hear about waiting applicants at most once a week, and only about those still marked as new.
- A reminder is sent once. When the deadline of a saved job moves afterwards, there is no second one.
- Hosts that put an idle API to sleep delay reminders until it wakes up.
- The link of a shared job opens a web page, and a button there opens the app. Opening the app straight from
  the link needs the final domain.
- A CV made from the profile does not change with it: the person presses a button to update it. It has no photo,
  and leaves out characters that the font lacks, such as emoji.
- The skills of an applicant are compared as words. "Bookkeeping" does not count when the job says
  "keeping books", so employers should not judge by the number alone.
- A saved search tells about jobs when they are first published, not when an employer changes one later so that it
  matches. Each new job is its own message, so a very wide search can bring many.
- iPhones get no push messages. The list in the app and email still work.
- The Amharic texts have not been reviewed by a native speaker. A notification
  stays in the language it was sent in. Dates use the Gregorian calendar in both languages.
- An email that fails is tried again for a day. A push message is only tried again for a few seconds;
  it stays in the list in the app. Emails with a link to confirm an address or reset a password are
  also tried for seconds only, because such links are not stored. People can ask for a new one.
- The dashboards keep tokens in `localStorage` (see [Security.md](Security.md#known-trade-off)).
- Pillow has an advisory without a fixed release, which does not affect this use of it.
