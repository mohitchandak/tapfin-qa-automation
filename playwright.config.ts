import { defineConfig, devices } from '@playwright/test';

export const SESSION_FILE = '.auth/standard-user.json';

export default defineConfig({
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0, // Failures caused by the practice apps should be seen, not hidden.
  reporter: [['list'], ['html', { open: 'never' }]],
  projects: [
    {
      name: 'api',
      testDir: 'tests/api',
      use: { baseURL: 'https://restful-booker.herokuapp.com' },
    },
    // Proves the SQL queries are correct.
    { name: 'data', testDir: 'tests/data', testMatch: 'queries.spec.ts' },
    // Fails when the supplied CSVs contain a data problem (they do).
    { name: 'data-gate', testDir: 'tests/data', testMatch: 'data-quality.spec.ts' },
    // Logs in once and saves the session for the ui project.
    {
      name: 'ui-login',
      testDir: 'tests/ui',
      testMatch: 'login.setup.ts',
      use: { ...uiOptions() },
    },
    {
      name: 'ui',
      testDir: 'tests/ui',
      dependencies: ['ui-login'],
      use: { ...uiOptions(), storageState: SESSION_FILE },
    },
  ],
});

function uiOptions() {
  return {
    ...devices['Desktop Chrome'],
    baseURL: 'https://www.saucedemo.com',
    testIdAttribute: 'data-test', // Sauce Demo's own test attribute
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  } as const;
}
