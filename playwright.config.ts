import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Local runs read the test account from a git-ignored .env; CI uses GitHub Secrets.
if (existsSync('.env')) process.loadEnvFile('.env');

for (const name of ['TEST_USER_EMAIL', 'TEST_USER_PASSWORD']) {
  if (!process.env[name]) {
    throw new Error(`${name} is not set. Add it to .env (see .env.example) or to the repository's GitHub Secrets.`);
  }
}

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: false,
  // All specs share one account and some clear its bookings, so files must not overlap
  workers: 1,
  retries: 0,
  reporter: 'html',

  use: {
    baseURL: 'https://eventhub.rahulshettyacademy.com',
    headless: true,
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
