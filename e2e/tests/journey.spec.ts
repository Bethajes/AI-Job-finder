import { expect, test, type Page } from '@playwright/test';
import {
  ADMIN_APP,
  API,
  EMPLOYER_APP,
  PASSWORD,
  PDF,
  RUN,
  SEEKER_APP,
  choose,
  emailFor,
  makeAdmin,
  register,
  signIn,
} from './support';

const COMPANY = `Abay Trading ${RUN}`;
const JOB = `Junior Accountant ${RUN}`;

test.describe.configure({ mode: 'serial' });

let employer: Page;
let seeker: Page;
let jobId: string;

test.beforeAll(async ({ browser }) => {
  employer = await browser.newPage();
  // The mobile app, at the size of a phone.
  seeker = await browser.newPage({ viewport: { width: 390, height: 844 } });
});
test.afterAll(async () => {
  await employer.close();
  await seeker.close();
});

const tap = (name: string) => seeker.getByRole('button', { name, exact: true }).click();

/** Screens below the current one stay in the page, hidden. */
const field = (label: string) =>
  seeker.locator(`[aria-label="${label}"]:is(input, textarea)`).filter({ visible: true });

/** A fresh start of the app, as after a while in the background. */
async function openTab(name: string) {
  await seeker.goto(SEEKER_APP);
  await seeker.getByRole('tab', { name }).click();
}

/** Picks from a list that slides up. */
async function pick(label: string, option: string) {
  await seeker.getByRole('button', { name: new RegExp(`^${label}:`) }).click();
  await seeker.getByRole('radio', { name: option, exact: true }).click();
}

/** The app keeps its token here on the web; on a phone it is in the secure store. */
async function seekerHeaders() {
  const token = await seeker.evaluate(() => localStorage.getItem('accessToken'));
  return { Authorization: `Bearer ${token}` };
}

test('a job seeker registers and completes a profile', async () => {
  await seeker.goto(SEEKER_APP);
  await expect(seeker.getByText('Find your next job')).toBeVisible();
  await tap('Create account');
  await tap('Create account');
  await expect(seeker.getByText('Enter a valid email address')).toBeVisible();
  await field('First name').fill('Sara');
  await field('Last name').fill('Tesfaye');
  await field('Email').fill(emailFor('sara'));
  await field('Phone (optional)').fill(`09${Date.now().toString().slice(-8)}`);
  await field('Password').fill(PASSWORD);
  await tap('Create account');
  await expect(seeker.getByText('Accept them to create an account.')).toBeVisible();
  await seeker.getByRole('checkbox', { name: /I have read and accept/ }).click();
  await tap('Create account');
  await expect(seeker.getByText('Hello, Sara')).toBeVisible();

  await expect(seeker.getByText('Your profile is 0% complete')).toBeVisible();
  await tap('Add your CV');
  const chooser = seeker.waitForEvent('filechooser');
  await tap('Add a CV');
  await (await chooser).setFiles(PDF);
  await expect(seeker.getByText('Sara CV.pdf')).toBeVisible();
  await tap('Go back');

  await tap('Add your profession');
  await field('Profession').fill('Accountant');
  await pick('City', 'Adama');
  await tap('Save');

  await tap('Add your skills');
  await field('Add a skill').fill('Accounting, Excel');
  await tap('Add');
  await pick('Add a language', 'Amharic');
  await pick('Amharic', 'Native');
  await tap('Save');

  await tap('Add your education');
  await field('School or university').fill('Adama University');
  await field('Degree or certificate').fill('BA');
  await field('Field of study').fill('Accounting');
  await tap('Save');
  await expect(seeker.getByText('Your profile is 70% complete')).toBeVisible();

  // The new CV does not take the place of the file that is used by default.
  await seeker.getByRole('tab', { name: 'Profile' }).click();
  await seeker.getByRole('button', { name: /^Your CVs/ }).click();
  await tap('Make a CV from my profile');
  await expect(seeker.getByText('CV Sara Tesfaye.pdf')).toBeVisible();
  await expect(
    seeker.getByRole('button', { name: 'Update the CV from my profile' }),
  ).toBeVisible();
  await tap('Go back');
  await seeker.getByRole('tab', { name: 'Home' }).click();
});

test('the job seeker saves a search and opens it again', async () => {
  await seeker.getByRole('tab', { name: 'Jobs' }).click();
  await field('Search jobs').fill(JOB);
  await tap('Save this search');
  await expect(seeker.getByText('Saved. You will hear about new jobs that match.')).toBeVisible();
  await seeker.getByRole('button', { name: 'Search saved' }).click();
  await expect(seeker.getByText(`“${JOB}”`, { exact: true })).toBeVisible();
  await tap('Show jobs');
  await expect(field('Search jobs')).toHaveValue(JOB);
  // It went back to the tabs, and did not put new ones on top.
  await expect(seeker.locator('[aria-label="Search jobs"]')).toHaveCount(1);
  await tap('Clear search');
  await seeker.getByRole('tab', { name: 'Home' }).click();
});

test('an employer registers and creates a company', async () => {
  await employer.goto(`${EMPLOYER_APP}/register`);
  await employer.getByLabel('First name').fill('Dawit');
  await employer.getByLabel('Last name').fill('Bekele');
  await employer.getByLabel('Email').fill(emailFor('dawit'));
  await employer.getByLabel('Password').fill(PASSWORD);
  await employer.getByRole('checkbox', { name: /I have read and accept/ }).click();
  await employer.getByRole('button', { name: /create/i }).click();

  await employer.getByRole('link', { name: 'Add your company' }).click();
  await employer.getByLabel('Company name').fill(COMPANY);
  await employer.getByLabel('Industry').fill('Retail and Trade');
  await employer.getByLabel('City').fill('Adama');
  await employer.getByRole('button', { name: 'Create company' }).click();
  await expect(employer.getByText('Company created')).toBeVisible();
});

test('the employer publishes a job', async ({ request }) => {
  await employer.goto(`${EMPLOYER_APP}/jobs/new`);
  await employer.getByRole('button', { name: 'Publish' }).click();
  await expect(employer.getByText('Use at least 3 characters')).toBeVisible();

  await employer.getByLabel('Job title').fill(JOB);
  await employer.getByLabel('Description').fill('Keep the books of a growing company in Adama.');
  await employer.getByLabel('Requirements').fill('BA in Accounting, or similar\nGood with Excel');
  await employer.getByLabel('City').fill('Adama');
  await expect(employer.getByLabel('Region')).toHaveValue('Oromia');
  await choose(employer, 'Education', "Bachelor's degree");
  await employer.getByLabel('From').fill('15000');
  await employer.getByLabel('To (').fill('20000');
  await employer.getByLabel('Skills').fill('Accounting, Excel');
  await employer.getByLabel('Your questions').fill('When can you start?');
  await employer.getByRole('button', { name: 'Publish' }).click();

  const row = employer.getByRole('row', { name: new RegExp(JOB) });
  await expect(row).toContainText('Published');
  await expect(row).toContainText('15,000');

  const found = await request.get(`${API}/jobs/search`, { params: { q: JOB, location: 'Adama' } });
  const [job] = (await found.json()).items;
  expect(job.title).toBe(JOB);
  jobId = job.id;
  const detail = await (await request.get(`${API}/jobs/${jobId}`)).json();
  expect(detail.requirements).toEqual(['BA in Accounting, or similar', 'Good with Excel']);
});

test('anyone can open the link of a job', async ({ browser }) => {
  await employer.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await employer.getByRole('button', { name: `Actions for ${JOB}` }).click();
  await employer.getByRole('menuitem', { name: 'Copy link to share' }).click();
  await expect(employer.getByText('Link copied')).toBeVisible();
  const link = await employer.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(`${EMPLOYER_APP}/job/${jobId}`);

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(link);
  await expect(visitor.getByRole('heading', { name: JOB })).toBeVisible();
  await expect(visitor.getByText('Good with Excel')).toBeVisible();
  // What Telegram shows, which does not run scripts.
  const html = await (await visitor.request.get(link)).text();
  expect(html).toContain(`<meta property="og:title" content="${JOB}, ${COMPANY}"/>`);

  // From there to the company, and to all open jobs.
  await visitor.getByRole('link', { name: COMPANY }).click();
  await expect(visitor.getByRole('heading', { name: COMPANY })).toBeVisible();
  await visitor.getByRole('link', { name: new RegExp(JOB) }).click();
  await visitor.getByRole('link', { name: 'See all open jobs' }).click();
  await visitor.getByRole('searchbox', { name: 'Job or company' }).fill(JOB);
  await visitor.getByRole('button', { name: 'Search' }).click();
  await expect(visitor).toHaveURL(/\/job\?q=/);
  await expect(visitor.getByRole('link', { name: new RegExp(JOB) }).first()).toBeVisible();
  await visitor.getByRole('combobox', { name: 'Employment type' }).click();
  await visitor.getByRole('option', { name: 'Internship' }).click();
  await expect(visitor).toHaveURL(/employment_type=internship/);
  await expect(visitor.getByText('No jobs found')).toBeVisible();
  await visitor.close();
});

test('a visitor looks at the job in the app, and comes back to it after signing in', async ({
  browser,
}) => {
  const visitor = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const press = (name: string | RegExp) => visitor.getByRole('button', { name, exact: true }).click();
  await visitor.goto(SEEKER_APP);
  await visitor.getByRole('tab', { name: 'Jobs' }).click();
  await visitor.getByLabel('Search jobs').fill(JOB);
  await press(`${JOB}, ${COMPANY}`);
  await visitor.getByRole('link', { name: `About ${COMPANY}` }).click();
  await press('Follow');
  await expect(visitor.getByText(/Create an account to follow companies/)).toBeVisible();
  await press('Go back');
  await press('Go back');
  await press('Apply');
  await expect(visitor.getByText(/Create an account to apply/)).toBeVisible();
  await press(/Already have an account/);
  const input = (label: string) => visitor.getByLabel(label, { exact: true }).filter({ visible: true });
  await input('Email').fill(emailFor('sara'));
  await input('Password').fill(PASSWORD);
  await press('Sign in');
  await press('Apply');
  await expect(visitor.getByText('Cover letter')).toBeVisible();
  await visitor.goto(SEEKER_APP);
  await expect(visitor.getByText('Hello, Sara')).toBeVisible();
  await visitor.close();
});

test('search engines find the job, but not the dashboard', async ({ request }) => {
  const robots = await (await request.get(`${EMPLOYER_APP}/robots.txt`)).text();
  expect(robots).toContain('Disallow: /\n');
  expect(robots).toContain(`Sitemap: ${EMPLOYER_APP}/sitemap.xml`);
  const sitemap = await (await request.get(`${EMPLOYER_APP}/sitemap.xml`)).text();
  expect(sitemap).toContain(`<loc>${EMPLOYER_APP}/job/${jobId}</loc>`);
  expect(sitemap).toMatch(/<loc>[^<]+\/company\/[^<]+<\/loc>/);
});

test('the job seeker is alerted, finds the job and applies once', async ({ request }) => {
  await expect(async () => {
    await seeker.reload();
    await seeker.getByRole('button', { name: /^Notifications, \d+ unread/ }).click({ timeout: 3000 });
  }).toPass();
  await expect(
    seeker.getByRole('button', { name: new RegExp(`New job for your search.*${JOB}`, 's') }),
  ).toBeVisible();
  await tap('Go back');
  await expect(seeker.getByText(/^Your profession · .*In your city/).first()).toBeVisible();

  await seeker.getByRole('tab', { name: 'Jobs' }).click();
  await field('Search jobs').fill('no such job at all');
  await expect(seeker.getByText('No jobs found')).toBeVisible();
  await field('Search jobs').fill(JOB);
  await tap('Open filters');
  await pick('Place', 'Oromia');
  await seeker.getByRole('checkbox', { name: 'Full time' }).click();
  await tap('Show jobs');
  await tap(`Save: ${JOB}`);
  await tap(`${JOB}, ${COMPANY}`);

  await expect(seeker.getByText('BA in Accounting, or similar')).toBeVisible();
  await tap('Apply');
  await expect(seeker.getByRole('radio', { name: 'Sara CV.pdf' })).toBeChecked();
  await field('Cover letter (optional)').fill('I kept books for two years.');
  await tap('Send application');
  await expect(seeker.getByText('Write an answer')).toBeVisible();
  await field('When can you start?').fill('On Monday');
  await tap('Send application');
  await expect(seeker.getByRole('button', { name: 'You applied' })).toBeDisabled();

  const again = await request.post(`${API}/applications`, {
    headers: await seekerHeaders(),
    multipart: { job_id: jobId, resume: PDF },
  });
  expect(again.status()).toBe(409);
});

test('the job seeker looks at the company and follows it', async () => {
  await seeker.getByRole('link', { name: `About ${COMPANY}` }).click();
  await expect(seeker.getByRole('heading', { name: COMPANY })).toBeVisible();
  await expect(seeker.getByText('Retail and Trade').last()).toBeVisible();
  await expect(seeker.getByRole('button', { name: `${JOB}, ${COMPANY}` })).toBeVisible();
  await tap('Follow');
  await expect(seeker.getByText('You hear about each new job of this company.')).toBeVisible();

  await tap('Go back');
  await tap('Go back');
  await seeker.getByRole('tab', { name: 'Profile' }).click();
  await tap('Companies you follow');
  await expect(seeker.getByText('Adama · Open jobs: 1')).toBeVisible();
  await tap(COMPANY);
  await expect(seeker.getByRole('button', { name: 'Stop following' })).toBeVisible();
  await tap('Go back');
  await tap('Go back');
});

test('the employer finds the applicant by skill', async () => {
  await employer.goto(`${EMPLOYER_APP}/applicants`);
  const search = employer.getByLabel('Name, profession, skill or past work');
  await search.fill('driver');
  await expect(employer.getByText('No applicants match')).toBeVisible();
  await employer.getByRole('button', { name: 'Clear' }).click();
  await expect(search).toHaveValue('');
  await search.fill('excel accountant');
  await expect(employer).toHaveURL(/q=excel\+accountant/);
  await employer.getByLabel('Order').click();
  await employer.getByRole('option', { name: 'Most skills for the job' }).click();
  await expect(employer).toHaveURL(/sort=skills/);
  await expect(employer.getByRole('link', { name: 'Sara Tesfaye' })).toBeVisible();
  await expect(employer.getByText(/^Skills for the job: .*Excel/)).toBeVisible();
});

test('the employer copies the job, and downloads the list', async () => {
  const download = employer.waitForEvent('download');
  await employer.getByRole('button', { name: 'Download for Excel' }).click();
  expect((await download).suggestedFilename()).toBe('Applicants.xlsx');

  await employer.goto(`${EMPLOYER_APP}/jobs`);
  await employer.getByRole('button', { name: `Actions for ${JOB}` }).click();
  await employer.getByRole('menuitem', { name: 'Use for a new job' }).click();
  await expect(employer.getByLabel('Your questions')).toHaveValue('When can you start?');
  await employer.getByLabel('Job title').fill('Office manager');
  await employer.getByRole('button', { name: 'Save as draft' }).click();
  await expect(employer.getByRole('row', { name: /Office manager/ })).toContainText('Draft');
  await employer.goto(`${EMPLOYER_APP}/applicants`);
});

test('the employer starts the review from the list', async () => {
  await employer.getByRole('checkbox', { name: 'Select everyone on this page' }).click();
  await employer.getByRole('button', { name: 'Start review (1)' }).click();
  const dialog = employer.getByRole('dialog');
  await expect(dialog.getByRole('listitem')).toHaveText(`Sara Tesfaye · ${JOB}`);
  await dialog.getByRole('button', { name: 'Start review (1)' }).click();
  await expect(employer.getByRole('cell', { name: 'Under review' })).toBeVisible();
  await expect(employer.getByRole('button', { name: 'Shortlist (1)' })).toBeVisible();
});

test('the employer reviews the applicant and invites them', async () => {
  await employer.goto(`${EMPLOYER_APP}/dashboard`);
  await employer.getByRole('link', { name: 'Sara Tesfaye' }).click();
  await expect(employer.getByRole('heading', { name: 'Sara Tesfaye' })).toBeVisible();
  await expect(employer.getByText('I kept books for two years.')).toBeVisible();
  await expect(employer.getByText('On Monday')).toBeVisible();
  await expect(employer.getByText('Adama University')).toBeVisible();

  const download = employer.waitForEvent('download');
  await employer.getByRole('button', { name: 'Download CV' }).click();
  expect((await download).suggestedFilename()).toContain('Sara CV.pdf');

  const act = async (name: string) => {
    await employer.getByRole('button', { name }).click();
    await employer.getByRole('dialog').getByRole('button', { name }).click();
  };
  await act('Shortlist');
  await employer.getByRole('button', { name: 'Invite to interview' }).click();
  await employer.getByLabel('Interview time').fill('2030-01-07T10:00');
  await employer.getByLabel('Place').fill('Bole, Edna Mall');
  await employer.getByRole('dialog').getByRole('button', { name: 'Invite to interview' }).click();
  await expect(employer.getByRole('button', { name: 'Make an offer' })).toBeVisible();

  await employer.getByLabel('Your notes').fill('Strong in Excel');
  await employer.getByRole('button', { name: 'Save notes' }).click();
  await expect(employer.getByText('Notes saved')).toBeVisible();
});

test('the job seeker sees the new status, and not the notes', async ({ request }) => {
  await openTab('Applications');
  await expect(seeker.getByText('Interview on 7 Jan 2030, 10:00')).toBeVisible();
  await tap(`${JOB}, ${COMPANY}`);
  await expect(seeker.getByText('Shortlisted')).toBeVisible();
  await expect(seeker.getByText('CV: Sara CV.pdf')).toBeVisible();

  const response = await request.get(`${API}/applications/me`, { headers: await seekerHeaders() });
  const [application] = (await response.json()).items;
  expect(application.status).toBe('interviewed');
  expect(JSON.stringify(application)).not.toContain('Strong in Excel');

  const other = await register(request, {
    email: emailFor('other'),
    first_name: 'Other',
    last_name: 'Employer',
    role: 'employer',
  });
  for (const path of ['', '/resume']) {
    const denied = await request.get(`${API}/applications/${application.id}${path}`, {
      headers: other,
    });
    expect(denied.status()).toBe(404);
  }
});

test('the interview moves, and the job seeker confirms the new time', async () => {
  await expect(seeker.getByText('Bole, Edna Mall')).toBeVisible();
  await employer.getByRole('button', { name: 'Change time or place' }).click();
  await expect(employer.getByRole('textbox', { name: 'Place' })).toHaveValue('Bole, Edna Mall');
  await employer.getByLabel('Interview time').fill('2030-01-08T14:30');
  await employer.getByRole('button', { name: 'Save and tell the applicant' }).click();
  await expect(employer.getByText('The interview is planned')).toBeVisible();

  // The old time is still on the screen.
  await tap('I will come');
  await expect(seeker.getByText('The interview has changed. Look at the new time.')).toBeVisible();
  await expect(seeker.getByText('8 Jan 2030, 14:30', { exact: true })).toBeVisible();
  await tap('I will come');
  await expect(seeker.getByText('You confirmed that you will come.')).toBeVisible();

  await employer.goto(`${EMPLOYER_APP}/dashboard`);
  const next = employer.getByRole('listitem').filter({ hasText: '8 Jan 2030, 14:30' });
  await expect(next).toContainText('Sara Tesfaye');
  await expect(next).toContainText('Confirmed');
});

test('the two sides write to each other', async () => {
  await tap('Messages');
  await expect(seeker.getByText('No messages yet')).toBeVisible();
  await field('Your message').fill('Is the interview in your office?');
  await tap('Send');
  // The field is emptied once the message is stored. Its own text would match as well.
  await expect(field('Your message')).toHaveValue('');
  await expect(seeker.getByText('Is the interview in your office?')).toBeVisible();

  await employer.goto(`${EMPLOYER_APP}/applicants`);
  await expect(employer.getByRole('row', { name: /Sara Tesfaye/ })).toContainText('New messages: 1');
  await employer.goto(`${EMPLOYER_APP}/notifications`);
  await employer.getByText(/Sara Tesfaye wrote to you/).click();
  await expect(employer.getByText('Is the interview in your office?')).toBeVisible();
  await employer.getByLabel('Your message').fill('Yes, bitch');
  await employer.getByRole('button', { name: 'Send message' }).click();
  await expect(employer.getByText(/Remove the insulting/)).toBeVisible();
  await employer.getByLabel('Your message').fill('Yes. Bring 500 birr.');
  await employer.getByRole('button', { name: 'Send message' }).click();

  await expect(seeker.getByText('Yes. Bring 500 birr.')).toBeVisible({ timeout: 15_000 });
  await expect(seeker.getByText(/ · Seen$/)).toBeVisible();
  await tap('Report');
  await seeker.getByRole('checkbox', { name: 'Asks for money' }).click();
  await tap('Send report');
  await expect(seeker.getByText('Our team will look at this message')).toBeVisible();
  await expect(seeker.getByText('Reported', { exact: true })).toBeVisible();

  await tap('Block messages');
  await tap('Block');
  await expect(seeker.getByText('You blocked this company.')).toBeVisible();
  await expect(employer.getByText('This conversation is closed.')).toBeVisible({ timeout: 15_000 });
  await tap('Unblock');
  await expect(field('Your message')).toBeVisible();
  await tap('Go back');
});

test('an administrator acts on a report', async ({ browser, request }) => {
  await tap('See the job');
  await tap('Report this job');
  await seeker.getByRole('checkbox', { name: 'Asks for money' }).click();
  await field('What happened?').fill('Wants 500 birr first');
  await tap('Send report');
  await expect(seeker.getByText('Our team will look at this job')).toBeVisible();

  const email = emailFor('hana');
  await register(request, { email, first_name: 'Hana', last_name: 'Alemu', role: 'employer' });
  const admin = await browser.newPage();
  await signIn(admin, ADMIN_APP, email);
  await expect(admin.getByText('for JobFinder administrators only')).toBeVisible();
  makeAdmin(email);
  await signIn(admin, ADMIN_APP, email);
  await expect(admin.getByRole('heading', { name: 'Overview' })).toBeVisible();

  await admin.getByRole('link', { name: 'Reported jobs' }).click();
  const row = admin.getByRole('row', { name: new RegExp(JOB) });
  await expect(row).toContainText('Wants 500 birr first');
  await row.getByRole('button', { name: /Actions/ }).click();
  await admin.getByRole('menuitem', { name: 'Take the job down' }).click();
  const confirm = admin.getByRole('dialog').getByRole('button', { name: 'Take down' });
  await expect(confirm).toBeDisabled();
  await admin.getByLabel('Reason, sent to the employer').fill('Employers may not charge applicants');
  await confirm.click();
  await expect(row).toBeHidden();

  await admin.getByRole('link', { name: 'Reported messages' }).click();
  const message = admin.getByRole('row', { name: new RegExp(`Bring 500 birr.*${JOB}`) });
  await expect(message).not.toContainText('Is the interview');
  await message.getByRole('button', { name: /Actions/ }).click();
  await admin.getByRole('menuitem', { name: 'Remove the message' }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'Remove the message' }).click();
  await expect(message).toBeHidden();
  await employer.reload();
  await expect(employer.getByText('Removed by JobFinder')).toBeVisible();

  await admin.getByRole('link', { name: 'Audit log' }).click();
  await expect(admin.getByRole('row', { name: /Job moderated/ }).first()).toContainText(email);
  await admin.close();

  expect((await request.get(`${API}/jobs/${jobId}`)).status()).toBe(404);
  expect((await request.get(`${EMPLOYER_APP}/job/${jobId}`)).status()).toBe(404);
  await employer.goto(`${EMPLOYER_APP}/notifications`);
  await expect(employer.getByText('Employers may not charge applicants')).toBeVisible();
  await employer.goto(`${EMPLOYER_APP}/jobs`);
  await expect(employer.getByRole('row', { name: new RegExp(JOB) })).toContainText('Taken down');
});

test('the job seeker downloads their data', async () => {
  await openTab('Profile');
  await tap('Settings');
  const [file] = await Promise.all([seeker.waitForEvent('download'), tap('Download my data')]);
  expect(file.suggestedFilename()).toBe('jobfinder-my-data.zip');
  await tap('Go back');
});

test('the job seeker withdraws, signs out and signs in again', async () => {
  await openTab('Applications');
  await tap(`${JOB}, ${COMPANY}`);
  await tap('Withdraw application');
  await tap('Withdraw');
  await expect(seeker.getByText('Your application was withdrawn.')).toBeVisible();
  await expect(seeker.getByRole('button', { name: 'Withdraw application' })).toBeHidden();

  await openTab('Profile');
  await expect(seeker.getByText('Adama University')).toBeVisible();
  await tap('Sign out');
  await seeker.getByRole('button', { name: 'Sign out', exact: true }).last().click();
  await expect(seeker.getByText('Find your next job')).toBeVisible();
  await expect(seeker.getByRole('tab')).toHaveCount(2);
  await tap('Sign in');
  await field('Email').fill(emailFor('sara'));
  await field('Password').fill('wrong-password');
  await tap('Sign in');
  await expect(seeker.getByText(/incorrect|invalid/i)).toBeVisible();
  await field('Password').fill(PASSWORD);
  await tap('Sign in');
  await expect(seeker.getByText('Hello, Sara')).toBeVisible();
});

test('the job seeker deletes the account on the web', async ({ page, request }) => {
  await page.goto(`${EMPLOYER_APP}/help`);
  await page.getByRole('link', { name: 'Delete your account on this website' }).click();
  const remove = async (password: string) => {
    await page.getByLabel('Email').fill(emailFor('sara'));
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Delete account' }).click();
    await page.getByRole('button', { name: 'Delete for good' }).click();
  };
  await remove('wrong-password');
  await expect(page.getByText(/incorrect|invalid/i)).toBeVisible();
  await remove(PASSWORD);
  await expect(page.getByRole('heading', { name: 'Your account was deleted' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('accessToken'))).toBeNull();
  const login = await request.post(`${API}/auth/login`, {
    data: { email: emailFor('sara'), password: PASSWORD },
  });
  expect(login.status()).toBe(401);
});

test('signing out protects the pages', async () => {
  await employer.getByRole('button', { name: 'Your account' }).click();
  await employer.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(employer).toHaveURL(/\/login/);
  await employer.goto(`${EMPLOYER_APP}/applicants`);
  await expect(employer).toHaveURL(/\/login\?next=/);
});
