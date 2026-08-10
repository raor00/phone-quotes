import { defineConfig } from '@playwright/test'

const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3000'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  outputDir: 'test-results',
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'auth.setup',
      testMatch: /auth\.setup\.ts/,
    },
    {
      name: 'local',
      dependencies: ['auth.setup'],
      testMatch: /smoke\/.*\.spec\.ts/,
      use: {
        storageState: 'playwright/.auth/operator.json',
      },
    },
    {
      name: 'staging',
      dependencies: ['auth.setup'],
      testMatch: /smoke\/.*\.spec\.ts/,
      use: {
        storageState: 'playwright/.auth/operator.json',
      },
    },
  ],
})
