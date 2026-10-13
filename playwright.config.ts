import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const SIGNED_IN_PORT = 4174;
// PLAYWRIGHT_CHANNEL=chrome or msedge runs the Chromium projects on an installed browser.
const channel = process.env.PLAYWRIGHT_CHANNEL || undefined;

export default defineConfig({
  testDir: 'e2e',
  // One server, one database for the whole run: tests use unique names instead of isolation.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }], ['list']] : [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'fr-FR',
  },
  // `npm run e2e` runs the two Chromium projects; `npm run e2e:all` and the CI run them all.
  projects: [
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'chromium-mobile', use: { ...devices['Pixel 7'], channel } },
    { name: 'firefox-desktop', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit-desktop', use: { ...devices['Desktop Safari'] } },
    { name: 'webkit-mobile', use: { ...devices['iPhone 14'] } },
  ],
  webServer: [
    {
      command: `npm run build && node e2e/serve.ts`,
      url: `http://127.0.0.1:${PORT}/api/health`,
      env: { PORT: String(PORT) },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // Signed-in mode as behind Cloudflare Access: tests send the account header the Worker
      // would set. Loopback only (the server refuses this mode elsewhere).
      command: `node e2e/serve.ts`,
      url: `http://127.0.0.1:${SIGNED_IN_PORT}/api/health`,
      env: { PORT: String(SIGNED_IN_PORT), IDENTITY_MODE: 'trusted-header' },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
