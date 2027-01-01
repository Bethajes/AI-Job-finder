# The pages in the app stores

What to paste into Google Play and the App Store, and how to make the pictures.
The rules were read on 2027-01-01: [Google's pictures](https://support.google.com/googleplay/android-developer/answer/9866151),
[Google's texts](https://support.google.com/googleplay/android-developer/answer/9859152),
[Apple's texts](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information),
[Apple's pictures](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/).

| What | Google Play | App Store |
| --- | --- | --- |
| Name | `google/<language>/title.txt` | `apple/en-US/name.txt` |
| Below the name | `short-description.txt` | `subtitle.txt` |
| Description | `full-description.txt` | The one for Google in `en-US`, without changes |
| Other texts | | `promotional-text.txt`, `keywords.txt` |
| Icon | `google/icon.png` | Comes with the app |
| Banner | `pictures/google/<language>/banner.png` | None |
| Screenshots | `pictures/google/<language>/phone` and `tablet` | `pictures/apple/en-US/…` |
| Descriptions of the screenshots for blind people | `alt` in `pictures.json` | |
| Questions about data | [data-safety.md](data-safety.md) | [data-safety.md](data-safety.md) |
| Category | Business | Business |

The App Store has [no Amharic](https://developer.apple.com/help/app-store-connect/reference/app-information/app-store-localizations/)
for its pages. The app itself speaks it there too.

`backend/tests/test_store_page.py` fails when a text is too long.

## Make the pictures

They show the real app with the invented companies of `backend/scripts/demo_data.py`. The words
above the screens are in `pictures.json`. With the Python environment of `backend` on the PATH and
ports 8000 and 8081 free:

```bash
createdb jobfinder_store
(cd mobile-app && npx expo export --platform web)
cd e2e && npm ci && npx playwright test -c store.config.ts
```

The 51 pictures are in `store/pictures` after about a minute. They are not in the repository.

They come from the web build of the app. Before you publish, open the same screens on a phone and
check that they look the same. If not, take the screenshots there.

## Before you can publish

- **Google, personal account:** an account made after 13 November 2023 must first run a closed test
  with [at least 12 people for 14 days without a break](https://support.google.com/googleplay/android-developer/answer/14151465).
  Ask them early.
- **The privacy policy** must be on a public web page, and its address goes to both stores.
- **An email address for help** that somebody reads. Google shows it on the page.
- **A test account** for the people who review the app, on the real service: register a job seeker,
  fill in the profile, and give the email and password to the store. It must keep working.
  Never put the invented jobs on the real service.
- **Who the app is for:** choose the ages yourself. With children among them, Google has more rules.
- **Ads:** the app has none.
- **The name:** look for other apps called JobFinder in both stores first.
- **The Amharic texts:** let somebody who speaks it every day read them.
