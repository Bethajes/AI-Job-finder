import { defineConfig } from '@playwright/test';
import { API, apiEnvironment } from './tests/support';

/**
 * Runs the real API, database and web apps, and the web
 * build of the mobile app. See README.md for what must be
 * installed and built first.
 */
export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  // The journey is one story, told in order.
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    actionTimeout: 10_000,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    locale: 'en-GB',
    timezoneId: 'Africa/Addis_Ababa',
  },
  webServer: [
    {
      command: 'npx expo serve dist --port 8081',
      cwd: '../mobile-app',
      url: 'http://localhost:8081',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'alembic upgrade head && uvicorn app.main:app --port 8000',
      cwd: '../backend',
      url: `${API}/health/ready`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      env: apiEnvironment,
    },
    ...[
      { cwd: '../employer-dashboard', port: 3000 },
      { cwd: '../admin-dashboard', port: 3001 },
    ].map(({ cwd, port }) => ({
      command: `npx next start -p ${port}`,
      cwd,
      url: `http://localhost:${port}/login`,
      reuseExistingServer: !process.env.CI,
    })),
  ],
});
