import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { API, PASSWORD, SEEKER_APP, apiEnvironment } from '../tests/support';

const STORE = join(__dirname, '../../store');
const OUT = process.env.STORE_OUT ?? join(STORE, 'pictures');
const SEEKER = 'sara@demo.example.com';

const LANGUAGES = {
  'en-US': { code: 'en', locale: 'en-US' },
  am: { code: 'am', locale: 'am-ET' },
} as const;
type Listing = keyof typeof LANGUAGES;

/** The words on the pictures, for each screen, in the order of the store page. */
const words: Record<
  Listing,
  { banner: string; screens: { screen: Screen; caption: string }[] }
> = JSON.parse(readFileSync(join(STORE, 'pictures.json'), 'utf8'));

type Screen =
  | 'jobs'
  | 'job'
  | 'recommended'
  | 'apply'
  | 'application'
  | 'messages'
  | 'searches';

/** Sizes that the stores take. `app` is the width of the screen in points. */
const SIZES: Record<
  string,
  { width: number; height: number; app: number; listings: Listing[]; captions?: false }
> = {
  // Between 1080 and 7680 for a place in Google's suggestions, and 9:16.
  'google/{listing}/phone': { width: 1080, height: 1920, app: 400, listings: ['en-US', 'am'] },
  // Google wants nothing around the app here.
  'google/{listing}/tablet': {
    width: 1620,
    height: 2880,
    // Divides the size without a rest: this picture is the screen itself.
    app: 648,
    listings: ['en-US', 'am'],
    captions: false,
  },
  // Apple has no Amharic store page.
  'apple/{listing}/iphone-6.3': { width: 1206, height: 2622, app: 402, listings: ['en-US'] },
  'apple/{listing}/iphone-6.9': { width: 1320, height: 2868, app: 440, listings: ['en-US'] },
  'apple/{listing}/ipad-13': { width: 2064, height: 2752, app: 1032, listings: ['en-US'] },
};

/** Of the picture. Google wants at most a fifth. */
const CAPTION = 0.17;
const MARGIN = 0.055;

const font = (name: string) =>
  readFileSync(join(__dirname, '../../backend/app/data/fonts', name)).toString('base64');

/** Phones write Amharic in Noto Sans Ethiopic. Inter has no Amharic letters. */
const ethiopic = (family: string, file: string) =>
  `@font-face{font-family:'${family}';src:url(data:font/ttf;base64,${file});` +
  `unicode-range:U+1200-139F,U+2D80-2DDF,U+AB00-AB2F}`;
const regular = font('NotoSansEthiopic-Regular.ttf');
const bold = font('NotoSansEthiopic-Bold.ttf');
const appFonts =
  ethiopic('Inter_400Regular', regular) +
  ethiopic('Inter_500Medium', regular) +
  ethiopic('Inter_700Bold', bold);

const inter = (weight: string) =>
  readFileSync(
    join(
      __dirname,
      `../../mobile-app/node_modules/@expo-google-fonts/inter/${weight}/Inter_${weight}.ttf`,
    ),
  ).toString('base64');
const pictureFonts =
  `@font-face{font-family:Words;src:url(data:font/ttf;base64,${inter('700Bold')})}` +
  ethiopic('Words', bold);

async function session() {
  const answer = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: SEEKER, password: PASSWORD }),
  });
  expect(answer.status).toBe(200);
  const tokens = await answer.json();
  const get = async (path: string) =>
    (await fetch(API + path, { headers: { Authorization: `Bearer ${tokens.access_token}` } })).json();
  // The newest job is the one that the job seeker has not applied for.
  const [job] = (await get('/jobs/search?limit=1')).items as Job[];
  const applications = (await get('/applications/me?limit=50')).items as Application[];
  return { tokens, job, application: applications.find((one) => one.status === 'interviewed')! };
}

type Job = { id: string; title: string };
type Application = { id: string; status: string; job: Job };

async function open(page: Page, screen: Screen, data: { job: Job; application: Application }) {
  const job = `/jobs/${data.job.id}`;
  const application = `/applications/${data.application.id}`;
  // Where it is, and a text that is only there once the screen has loaded.
  const [path, text]: [string, string | RegExp] = {
    jobs: ['/jobs', data.job.title],
    job: [job, data.job.title],
    recommended: ['/recommended', data.job.title],
    apply: [job, data.job.title],
    application: [application, data.application.job.title],
    messages: [`${application}/messages`, /Hanna|ሐናን/],
    searches: ['/searches', /Adama|አዳማ/],
  }[screen] as [string, string | RegExp];
  await page.goto(SEEKER_APP + path);
  await expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  if (screen === 'apply') {
    const name = /^(Apply|አመልክት)$/;
    await page.getByRole('button', { name }).filter({ visible: true }).first().click();
  }
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
}

function readPng(path: string) {
  const file = readFileSync(path);
  return { width: file.readUInt32BE(16), height: file.readUInt32BE(20), hasAlpha: file[25] === 6 };
}

/** The caption above the real screen of the app. */
async function picture(
  browser: Browser,
  size: { width: number; height: number },
  caption: string,
  shot: Buffer,
  path: string,
) {
  const { width, height } = size;
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<style>${pictureFonts}
    *{box-sizing:border-box;margin:0}
    body{width:${width}px;height:${height}px;background:#0F766E;overflow:hidden}
    p{height:${height * CAPTION}px;padding:0 ${width * 0.08}px;display:flex;align-items:center;
      justify-content:center;text-align:center;text-wrap:balance;color:#fff;
      font:${width * 0.062}px/1.3 Words}
    img{display:block;margin:0 auto;width:${width * (1 - 2 * MARGIN)}px;
      border-radius:${width * 0.035}px ${width * 0.035}px 0 0}
    </style><p>${caption}</p><img src="data:image/png;base64,${shot.toString('base64')}">`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path });
  await page.close();
}

for (const [listing, { code, locale }] of Object.entries(LANGUAGES) as [
  Listing,
  (typeof LANGUAGES)[Listing],
][]) {
  test(`pictures for the store page in ${code}`, async ({ browser }) => {
    execFileSync('python', ['scripts/demo_data.py', '--language', code], {
      cwd: '../backend',
      env: {
        ...process.env,
        ...apiEnvironment,
        DATABASE_URL: process.env.DATABASE_URL,
        DEMO_PASSWORD: PASSWORD,
      },
    });
    const { tokens, ...data } = await session();

    await Promise.all(
      Object.entries(SIZES)
        .filter(([, size]) => size.listings.includes(listing))
        .map(async ([folder, { width, height, app, captions = true }]) => {
          const shotWidth = captions ? width * (1 - 2 * MARGIN) : width;
          const shotHeight = captions ? height * (1 - CAPTION) : height;
          const context = await browser.newContext({
            locale,
            timezoneId: 'Africa/Addis_Ababa',
            viewport: { width: app, height: Math.round((shotHeight * app) / shotWidth) },
            deviceScaleFactor: shotWidth / app,
          });
          await context.addInitScript(
            ({ css, access, refresh }) => {
              localStorage.setItem('accessToken', access);
              localStorage.setItem('refreshToken', refresh);
              document.addEventListener('DOMContentLoaded', () => {
                document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
              });
            },
            { css: appFonts, access: tokens.access_token, refresh: tokens.refresh_token },
          );
          const page = await context.newPage();
          // `expo serve` knows no address but the first. The app finds the screen itself.
          await page.route(
            (url) => url.origin === SEEKER_APP && !url.pathname.includes('.'),
            (route) => route.continue({ url: `${SEEKER_APP}/` }),
          );
          const to = join(OUT, folder.replace('{listing}', listing));
          mkdirSync(to, { recursive: true });
          for (const [index, { screen, caption }] of words[listing].screens.entries()) {
            await open(page, screen, data);
            const path = join(to, `${index + 1}-${screen}.png`);
            const shot = await page.screenshot();
            if (captions) await picture(browser, { width, height }, caption, shot, path);
            else writeFileSync(path, shot);
            expect(readPng(path)).toEqual({ width, height, hasAlpha: false });
          }
          await context.close();
        }),
    );
  });
}

test('banners for Google Play', async ({ browser }) => {
  const size = { width: 1024, height: 500 };
  const logo = readFileSync(
    join(__dirname, '../../mobile-app/assets/images/android-icon-foreground.png'),
  ).toString('base64');
  const page = await browser.newPage({ viewport: size });
  for (const [listing, { banner }] of Object.entries(words)) {
    await page.setContent(`<style>${pictureFonts}
      *{box-sizing:border-box;margin:0}
      body{width:1024px;height:500px;background:#0F766E;color:#fff;font-family:Words;
        display:flex;flex-direction:column;align-items:center;justify-content:center}
      div{display:flex;align-items:center}
      img{width:300px;margin:-60px -56px -60px -90px}
      h1{font-size:96px;letter-spacing:-2px}
      p{margin-top:24px;font-size:38px;text-align:center}
      </style><div><img src="data:image/png;base64,${logo}"><h1>JobFinder</h1></div>
      <p>${banner}</p>`);
    await page.evaluate(() => document.fonts.ready);
    const folder = join(OUT, 'google', listing);
    mkdirSync(folder, { recursive: true });
    await page.screenshot({ path: join(folder, 'banner.png') });
    expect(readPng(join(folder, 'banner.png'))).toEqual({ ...size, hasAlpha: false });
  }
  await page.close();
});
