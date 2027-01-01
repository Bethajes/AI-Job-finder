# What the app collects

Answers for [Google's Data safety form](https://support.google.com/googleplay/android-developer/answer/10787469)
and [Apple's App Privacy](https://developer.apple.com/app-store/app-privacy-details/), from what the
code does on 2027-01-01. Change them when the code changes. They must also agree with the privacy policy,
so let the person who writes it read this page.

| What a person gives | Needed? | Google's name | Apple's name |
| --- | --- | --- | --- |
| First and last name | Yes | Name | Name |
| Email address | Yes | Email address | Email Address |
| Phone number | No | Phone number | Phone Number |
| Number of the account | Yes | User IDs | User ID |
| City, profession, summary, skills, languages, education, work experience | No | Other info | Other User Content |
| Profile photo | No | Photos | Photos or Videos |
| CV | No | Files and docs | Other User Content |
| Messages with a company | No | Other in-app messages | Emails or Text Messages |
| Cover letters, answers to an employer, reports | No | Other user-generated content | Other User Content |
| Saved searches | No | In-app search history | Search History |
| Saved jobs, followed companies, applications | No | Other actions | Product Interaction |
| Address of the phone for notifications | No | Device or other IDs | Device ID |

**For each of them**

- Purpose: App functionality. For the name, the email address and the account also Account management
  (Google). For profile, skills and city also Personalization: the list of jobs that fit.
- Collected, and linked to the person. Not only for a moment.
- Used for advertising or to follow people in other apps: no.

**Shared with others (Google):** no. An employer gets the profile, CV, email address and phone number when
a person applies. The app says so above the button, and Google does not count what a person does on
purpose. The companies that store files and send emails and notifications for JobFinder work on its
behalf, and Google does not count those either.

**Security**

- Encrypted on the way: yes, if `EXPO_PUBLIC_API_URL` starts with `https://`.
- People can have their data deleted: yes, in the app under Settings, and on
  `https://<employer dashboard>/delete-account`.

**Not collected:** place from the phone's GPS, contacts, calendar, payments, health, age, gender, religion,
ethnicity, and how people move through the app. The app sends no crash reports.

**What the server also keeps:** the internet address (IP) of each request in its log and with each
application, and the kind of phone or browser with each sign-in. They are for security, and JobFinder does
not work out a place from them. Neither form has a line for them. Mention them in the privacy policy.
