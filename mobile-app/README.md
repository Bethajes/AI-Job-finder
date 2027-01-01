# JobFinder mobile app

For job seekers, on Android and iOS. Expo SDK 57, React Native, TypeScript, React
Navigation, TanStack Query, Zustand, React Hook Form and Zod.

```bash
npm install
cp .env.example .env    # where the API is
npx expo start
```

| Where the app runs | `EXPO_PUBLIC_API_URL` |
| --- | --- |
| iOS simulator, web | `http://localhost:8000/api/v1` |
| Android emulator | `http://10.0.2.2:8000/api/v1` |
| Your own phone | `http://<address of your computer>:8000/api/v1`, with the API started with `--host 0.0.0.0` |

## What it does

- Register, sign in, reset a password, confirm an email address
- Profile: photo, summary, skills, languages, education, work experience, several CVs
- Search with filters for place, work arrangement, type, experience, education,
  salary, industry, company and date
- Save jobs, apply with a saved or a new CV, follow the history, withdraw
- Notifications, notification settings, reporting a job
- Change password, sign out everywhere, delete the account

Employers who sign in are sent to their dashboard on the web
(`EXPO_PUBLIC_EMPLOYER_APP_URL`).

## How it is organised

```
src/
├── api/          requests, and renewing the session
├── components/   common/ is the design system; jobs/, profile/, auth/
├── constants/    colours and sizes; labels for the API's short names
├── hooks/        one file for each kind of data
├── navigation/   screens and links (jobfinder://jobs/<id>)
├── screens/      auth/, main/, profile/
├── services/     files, push messages, query cache
├── store/        the signed-in user
└── utils/        forms, formatting, errors, storage
```

- **Session**: tokens are in the secure store of the phone. A request that is
  refused renews the session once. A lost connection never signs anyone out.
  Signing out clears everything that was loaded.
- **Slow connections**: jobs that were seen are kept for a day. Nothing about the
  person is kept that way. Uploads get two minutes.
- **Dialogs**: use `confirm`, `showMessage` and `showError`, not `Alert`, which does
  nothing on the web.
- **Styles** use `StyleSheet` with `constants/theme.ts`, not NativeWind.

## Push messages

They need a Firebase project and a development or store build; Expo Go cannot
receive them. Put `google-services.json` here (it is ignored by git) and
`app.config.js` picks it up. On EAS, upload it as the file variable
`GOOGLE_SERVICES_JSON`. iPhones do not receive push messages yet: the API sends
through Firebase, and that needs the Firebase iOS SDK in the app. People still see
everything in the notification list and by email.

## Checks

```bash
npm run typecheck
npm run lint
npm test
```

The browser tests in [e2e](../e2e/README.md) use the web build of this app:
`npx expo export --platform web`.
