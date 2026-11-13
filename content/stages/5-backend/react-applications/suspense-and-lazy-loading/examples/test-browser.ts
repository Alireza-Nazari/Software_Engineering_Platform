// Run after npm run build. Node 26 runs this TypeScript file directly.
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { preview } from 'vite';

const server = await preview({
  root: import.meta.dirname,
  configFile: false,
  preview: { host: '127.0.0.1', port: 0, open: false },
});
const address = server.httpServer.address();
assert(address && typeof address !== 'string');
const origin = `http://127.0.0.1:${address.port}`;
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;

try {
  browser = await chromium.launch();
  for (const width of [1440, 390]) {
    for (const colorScheme of ['light', 'dark'] as const) {
      const page = await browser.newPage({
        viewport: { width, height: 900 }, colorScheme,
      });
      let requests = 0;
      let release: () => void = () => {};
      const gate = new Promise<void>((resolve) => { release = resolve; });
      await page.route(/\/assets\/ReportPanel-[^/]+\.js$/, async (route) => {
        requests += 1;
        await gate;
        await route.continue();
      });
      await page.goto(origin);
      await expect(page.getByRole('heading', { name: 'Orders', exact: true })).toBeVisible();
      assert.equal(requests, 0, 'The report must not load on initial render');
      await page.getByRole('button', { name: 'Show report' }).click();
      await expect(page.getByRole('status')).toHaveText('Loading report...');
      await page.getByRole('button', { name: 'Shell clicks: 0' }).click();
      await expect(page.getByRole('button', { name: 'Shell clicks: 1' })).toBeVisible();
      release();
      await expect(page.getByRole('heading', { name: 'Monthly report' })).toBeVisible();
      await expect(page.getByRole('status')).toHaveCount(0);
      await page.getByLabel('Report notes').fill('Keep this note');
      await page.getByRole('button', { name: 'Shell clicks: 1' }).click();
      await expect(page.getByLabel('Report notes')).toHaveValue('Keep this note');
      await page.getByRole('button', { name: 'Hide report' }).click();
      await page.getByRole('button', { name: 'Show report' }).click();
      await expect(page.getByLabel('Report notes')).toHaveValue('');
      assert.equal(requests, 1, 'Reopening must reuse the loaded module');
      assert(await page.evaluate(() =>
        document.documentElement.scrollWidth <= window.innerWidth));
      await page.close();
      console.log(`PASS ${width}px ${colorScheme}: deferred load, shell, state, cache`);
    }
  }

  const page = await browser.newPage();
  await page.route(/\/assets\/ReportPanel-[^/]+\.js$/, (route) => route.abort());
  await page.goto(origin);
  await page.getByRole('button', { name: 'Show report' }).click();
  await expect(page.getByRole('alert')).toContainText('Report unavailable.');
  await expect(page.getByRole('status')).toHaveCount(0);
  await page.getByRole('button', { name: 'Shell clicks: 0' }).click();
  await expect(page.getByRole('button', { name: 'Shell clicks: 1' })).toBeVisible();
  await page.unrouteAll();
  await page.getByRole('button', { name: 'Reload page' }).click();
  await expect(page.getByRole('button', { name: 'Show report' })).toBeVisible();
  await page.getByRole('button', { name: 'Show report' }).click();
  await expect(page.getByRole('heading', { name: 'Monthly report' })).toBeVisible();
  console.log('PASS failed import: error boundary, working shell, reload recovery');
  await page.close();
} finally {
  await browser?.close();
  await new Promise<void>((resolve, reject) => {
    server.httpServer.close((error) => error ? reject(error) : resolve());
  });
}
