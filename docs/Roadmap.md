# Roadmap

V1 was built in phases, each through pull requests into `develop`. See [Audit.md](Audit.md) for
the starting point and [PRD.md](PRD.md) for what it does.

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Repository audit and foundation | Done |
| 2 | Authentication and authorization | Done |
| 3 | Database and user profiles | Done |
| 4 | Company and employer management | Done |
| 5 | Job creation and management | Done |
| 6 | Job discovery and search | Done |
| 7 | Application management | Done |
| 8 | Mobile application | Done. Not yet tried on physical phones. |
| 9 | Employer dashboard | Done |
| 10 | Admin dashboard | Done |
| 11 | Notifications and file storage | Done. Email, push and Cloudinary not yet tried with real accounts. |
| 12 | Security and performance | Done |
| 13 | Automated and end-to-end testing | Done |
| 14 | Deployment preparation | Prepared. Nothing has been deployed. |
| 15 | Final production readiness audit | See [Release.md](Release.md) |

V2 is complete, and like V1 waits for accounts to go online:

| Feature | Status |
| --- | --- |
| Search that forgives typing mistakes | Done |
| Several people for one company | Done |
| Amharic in the three apps | Done, with emails and notifications |
| Job matching by skills, place and experience, without AI | Done |
| Failed emails are tried again | Done |
| Messages between employers and applicants, with reports | Done |
| Reminders before interviews and before saved jobs close | Done |
| Reminders for employers about waiting applicants and closing jobs | Done |
| A CV made from the profile, without AI | Done |
| Searching and sorting applicants by fixed rules, without AI | Done |
| One step for several applicants at once | Done |
| Interviews with a place, changes and a confirmation | Done |
| Questions of the employer for everyone who applies | Done |
| Starting a job from an old one, and applicants as an Excel file | Done |
| Saved searches with alerts for new jobs | Done |
| Company pages in the app, and following a company | Done |
| Web pages for shared jobs, with previews | Done. Not yet tried on Telegram or WhatsApp. |
| Finding jobs and companies on the web, without the app | Done. Search engines can find them once the site is online. |

V3 prepares the launch and the first users:

| Feature | Status |
| --- | --- |
| Downloading everything that is kept about oneself | Done |
| Blocking in the messages, a help page, and deleting an account on the web | Done |
| Accepting terms at the registration, links to them, and a contact address | Done, switched on by settings |
| Looking at jobs and companies in the app without an account | Done |
| Texts and pictures for the app stores, and the answers about data | Done in [store/](../store/README.md). Not yet compared with a physical phone. |
| A filter for insults in messages, jobs and company pages | Done in English, the Amharic words are missing |

## Before a launch

1. Create the accounts in [DEPLOYMENT.md](../DEPLOYMENT.md) and deploy a staging copy.
2. Get terms and a privacy policy from somebody who knows Ethiopian law, and set them
   ([Environment.md](Environment.md)). The app stores ask for both.
3. For Google Play with a personal account, find 12 people who test the app for 14 days
   ([store/README.md](../store/README.md)).
4. Go through [QA-CHECKLIST.md](QA-CHECKLIST.md).

## Good next steps

- A review of the Amharic by a native speaker
- Push messages on iPhones (needs the Firebase SDK in the iOS app)
- Sessions in `HttpOnly` cookies for the dashboards, once everything has its own domain

## Later, if approved

Signing in with Google, AI matching and CV analysis, subscriptions and payments.
