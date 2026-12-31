import { expect, test, type Page } from '@playwright/test';
import {
  ADMIN_APP,
  API,
  EMPLOYER_APP,
  PASSWORD,
  PDF,
  RUN,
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
let seeker: { Authorization: string };
let jobId: string;

test.beforeAll(async ({ browser }) => {
  employer = await browser.newPage();
});
test.afterAll(async () => {
  await employer.close();
});

test('a job seeker registers and completes a profile', async ({ request }) => {
  seeker = await register(request, {
    email: emailFor('sara'),
    first_name: 'Sara',
    last_name: 'Tesfaye',
    role: 'job_seeker',
  });
  const profile = await request.put(`${API}/profiles/me/job-seeker`, {
    headers: seeker,
    data: {
      title: 'Accountant',
      skills: ['Accounting', 'Excel'],
      city: 'Adama',
      education: [{ institution: 'Adama University', degree: 'BA', field_of_study: 'Accounting' }],
      languages: [{ name: 'Amharic', proficiency: 'native' }],
    },
  });
  expect(profile.status(), await profile.text()).toBe(200);
});

test('an employer registers and creates a company', async () => {
  await employer.goto(`${EMPLOYER_APP}/register`);
  await employer.getByLabel('First name').fill('Dawit');
  await employer.getByLabel('Last name').fill('Bekele');
  await employer.getByLabel('Email').fill(emailFor('dawit'));
  await employer.getByLabel('Password').fill(PASSWORD);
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

test('the job seeker is alerted, applies once, and only once', async ({ request }) => {
  await expect
    .poll(async () => {
      const list = await request.get(`${API}/notifications`, { headers: seeker });
      return (await list.json()).items.map((item: { type: string }) => item.type);
    })
    .toContain('new_job');

  const send = () =>
    request.post(`${API}/applications`, {
      headers: seeker,
      multipart: { job_id: jobId, cover_letter: 'I kept books for two years.', resume: PDF },
    });
  expect((await send()).status()).toBe(201);
  expect((await send()).status()).toBe(409);
});

test('the employer reviews the applicant and invites them', async () => {
  await employer.goto(`${EMPLOYER_APP}/dashboard`);
  await employer.getByRole('link', { name: 'Sara Tesfaye' }).click();
  await expect(employer.getByRole('heading', { name: 'Sara Tesfaye' })).toBeVisible();
  await expect(employer.getByText('I kept books for two years.')).toBeVisible();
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
  await employer.getByRole('dialog').getByRole('button', { name: 'Invite to interview' }).click();
  await expect(employer.getByRole('button', { name: 'Make an offer' })).toBeVisible();

  await employer.getByLabel('Your notes').fill('Strong in Excel');
  await employer.getByRole('button', { name: 'Save notes' }).click();
  await expect(employer.getByText('Notes saved')).toBeVisible();
});

test('the job seeker sees the new status, and not the notes', async ({ request }) => {
  const response = await request.get(`${API}/applications/me`, { headers: seeker });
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

test('an administrator acts on a report', async ({ browser, request }) => {
  const reported = await request.post(`${API}/jobs/${jobId}/report`, {
    headers: seeker,
    data: { reason: 'asks-for-money', details: 'Wants 500 birr first' },
  });
  expect(reported.status()).toBe(201);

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

  await admin.getByRole('link', { name: 'Audit log' }).click();
  await expect(admin.getByRole('row', { name: /Job moderated/ }).first()).toContainText(email);
  await admin.close();

  expect((await request.get(`${API}/jobs/${jobId}`)).status()).toBe(404);
  await employer.goto(`${EMPLOYER_APP}/notifications`);
  await expect(employer.getByText('Employers may not charge applicants')).toBeVisible();
  await employer.goto(`${EMPLOYER_APP}/jobs`);
  await expect(employer.getByRole('row', { name: new RegExp(JOB) })).toContainText('Taken down');
});

test('signing out protects the pages', async () => {
  await employer.getByRole('button', { name: 'Your account' }).click();
  await employer.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(employer).toHaveURL(/\/login/);
  await employer.goto(`${EMPLOYER_APP}/applicants`);
  await expect(employer).toHaveURL(/\/login\?next=/);
});
