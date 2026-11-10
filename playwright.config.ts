/**
 * Playwright end-to-end tests: tests/e2e/<team>/*.spec.ts (each team owns its folder).
 * Runs against the production build served by `astro preview` (build first: `npm run build`).
 * The offline team adds the network-disabled offline suite and may tune this file in
 * coordination with foundation. Note: Astro 7 runs one preview server per project, so a
 * preview already running on the same port is reused locally. Owner: foundation.
 */
import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 4321);
// Browser setup: run `npx playwright install chromium` once per Playwright upgrade. Without it
// every test fails with "Executable doesn't exist". Alternatively use an installed Google Chrome instead of Playwright's bundled browser with E2E_CHANNEL=chrome
// (handy when `npx playwright install` has not been run for this Playwright version).
// Islands hydrate after load, so a loaded machine can miss the default 5 s assertion timeout;
// the cap on workers keeps local runs from starving each other (override with E2E_WORKERS).
const channel = process.env.E2E_CHANNEL;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: process.env.E2E_WORKERS ? Number(process.env.E2E_WORKERS) : process.env.CI ? undefined : 4,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    ...(channel ? { channel } : {}),
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npx astro preview --port ${PORT}`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
