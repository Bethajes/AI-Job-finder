# Checks by hand before a launch

The automated tests cover the workflows (see [Testing.md](Testing.md)). These things they cannot
see. Use a staging deployment with real accounts, and write down the date and result.

## Outside services

- [ ] A verification email and a reset email arrive, also at Gmail, and their links open
- [ ] A photo, a logo and a CV survive a new deploy (they are in Cloudinary)
- [ ] The Cloudinary address of a CV does not open without signing in
- [ ] A status change reaches an Android phone as a push message, and a tap opens the application
- [ ] A forced error appears in Sentry without personal data

## On phones

- [ ] A cheap Android phone and an iPhone: register, complete the profile, search, apply
- [ ] The same on a slow mobile connection
- [ ] The button "Add to Google Calendar" opens the event with the right time and place
- [ ] A message from the employer reaches the phone, a tap opens the conversation, and the keyboard does not hide the text field
- [ ] A job shared on Telegram and WhatsApp shows its title, and the button on the page opens the app
- [ ] `/sitemap.xml` and `/robots.txt` name the final domain, and Google's Rich Results Test accepts a job page
- [ ] Make a CV from the profile in English and in Amharic, open it on the phone, and send it
- [ ] Aeroplane mode in the middle: a clear message, and nobody is signed out
- [ ] Large text and a screen reader
- [ ] The three apps in Amharic, read by a native speaker

## Dashboards

- [ ] Current Chrome, Firefox and Safari, and a phone
- [ ] Pages and dialogs with the keyboard only

## Operations

- [ ] `/api/v1/health/ready` answers, and an outside monitor watches it
- [ ] Two people on different networks appear with different addresses in the audit log
- [ ] The eleventh sign-in to one account within a minute gets 429
- [ ] The dashboards work, and another website is refused by CORS
- [ ] A database backup was restored into an empty database
- [ ] A deploy was rolled back once, for practice

## People

- [ ] Privacy policy and terms, written or checked by somebody who knows Ethiopian law
- [ ] Somebody answers reports, verification requests and email
