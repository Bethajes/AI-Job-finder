import { defineConfig } from '@playwright/test';
import { API, apiEnvironment } from './tests/support';

const DATABASE_URL =
  process.env.STORE_DATABASE_URL ??
  'postgresql+asyncpg://postgres:postgres@localhost:5432/jobfinder_store';

/** For `demo_data.py`, which the pictures call between the languages. */
process.env.DATABASE_URL = DATABASE_URL;

/** Makes the pictures for the app stores. See ../store/README.md. */
export default defineConfig({
  testDir: './store',
  outputDir: './store-results',
  timeout: 120_000,
  workers: 1,
  reporter: 'list',
  use: { actionTimeout: 10_000 },
  // A server that already runs could show other data than the invented one.
  webServer: [
    {
      command: 'npx expo serve dist --port 8081',
      cwd: '../mobile-app',
      url: 'http://localhost:8081',
    },
    {
      command: 'alembic upgrade head && uvicorn app.main:app --port 8000',
      cwd: '../backend',
      url: `${API}/health/ready`,
      env: { ...apiEnvironment, DATABASE_URL },
    },
  ],
});
