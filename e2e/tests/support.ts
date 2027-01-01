import { execFileSync } from 'node:child_process';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const API = 'http://localhost:8000/api/v1';
export const EMPLOYER_APP = 'http://localhost:3000';
export const ADMIN_APP = 'http://localhost:3001';
export const SEEKER_APP = 'http://localhost:8081';
export const PASSWORD = 'correct-horse-battery';

/** Different for each run, so that the database does not need to be empty. */
export const RUN = Date.now().toString(36);
export const emailFor = (who: string) => `${who}-${RUN}@example.com`;

export async function register(
  request: APIRequestContext,
  data: { email: string; first_name: string; last_name: string; role: string }
): Promise<{ Authorization: string }> {
  const response = await request.post(`${API}/auth/register`, {
    data: { ...data, password: PASSWORD, accepts_terms: true },
  });
  expect(response.status(), await response.text()).toBe(201);
  return { Authorization: `Bearer ${(await response.json()).access_token}` };
}

/** Administrators are made on the server, never through the API. */
export function makeAdmin(email: string) {
  execFileSync('python', ['scripts/create_admin.py', email], {
    cwd: '../backend',
    env: { ...process.env, ...apiEnvironment },
  });
}

export const apiEnvironment = {
  DATABASE_URL:
    process.env.E2E_DATABASE_URL ??
    'postgresql+asyncpg://postgres:postgres@localhost:5432/jobfinder_e2e',
  SECRET_KEY: 'e2e-only-secret-key-0123456789abcdef',
  TERMS_URL: 'http://localhost:3000/help#terms',
  PRIVACY_URL: 'http://localhost:3000/help#privacy',
  TERMS_VERSION: '2027-02-01',
  SUPPORT_EMAIL: 'help@example.com',
  JWT_SECRET_KEY: 'e2e-only-jwt-secret-key-0123456789abcdef',
  UPLOAD_DIR: process.env.E2E_UPLOAD_DIR ?? '/tmp/jobfinder-e2e-uploads',
};

export async function signIn(page: Page, app: string, email: string) {
  await page.goto(`${app}/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

/** Picks an option in one of the app's own select boxes. */
export async function choose(page: Page, label: string, option: string) {
  await page.getByRole('combobox', { name: label }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

export const PDF = {
  name: 'Sara CV.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from('%PDF-1.4\n%end to end test\n'),
};
