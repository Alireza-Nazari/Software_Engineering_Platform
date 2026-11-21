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
      await expect(page.getByRole('status')).toHaveText('Report loaded.');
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
  await expect(page.getByRole('status')).toHaveText('');
  await page.getByRole('button', { name: 'Shell clicks: 0' }).click();
  await expect(page.getByRole('button', { name: 'Shell clicks: 1' })).toBeVisible();
  await page.unrouteAll();
  await page.getByRole('button', { name: 'Reload page' }).click();
  await expect(page.getByRole('button', { name: 'Show report' })).toBeVisible();
  await page.getByRole('button', { name: 'Show report' }).click();
  await expect(page.getByRole('heading', { name: 'Monthly report' })).toBeVisible();
  console.log('PASS failed import: error boundary, working shell, reload recovery');
  await page.close();

  // Production failure: the chunk is gone (404) after a deploy, then a transient abort.
  const stale = await browser.newPage();
  let staleRequests = 0;
  let mode: 'missing' | 'abort' | 'ok' = 'missing';
  await stale.route(/\/assets\/ReportPanel-[^/]+\.js$/, (route) => {
    staleRequests += 1;
    if (mode === 'missing') return route.fulfill({ status: 404, body: 'Not found' });
    if (mode === 'abort') return route.abort();
    return route.continue();
  });
  await stale.addInitScript(() => {
    (window as unknown as { preloadErrors: number }).preloadErrors = 0;
    window.addEventListener('vite:preloadError', () => {
      (window as unknown as { preloadErrors: number }).preloadErrors += 1;
    });
  });
  await stale.goto(`${origin}/?recover`);
  await stale.getByRole('button', { name: 'Show report' }).click();
  await expect(stale.getByRole('alert')).toContainText('Report unavailable.');
  const afterFirst = staleRequests;
  await stale.getByRole('button', { name: 'Try again' }).click();
  await expect(stale.getByRole('alert')).toContainText('Report unavailable.');
  console.log(`requests after first failure: ${afterFirst}; after Try again with chunk still missing: ${staleRequests}`);
  assert(staleRequests > afterFirst, 'A fresh lazy type must request the chunk again');
  const events = await stale.evaluate(() =>
    (window as unknown as { preloadErrors: number }).preloadErrors);
  assert(events >= 1, 'Vite announces a failed chunk with vite:preloadError');
  console.log(`vite:preloadError events seen: ${events}`);
  mode = 'ok';
  await stale.getByRole('button', { name: 'Try again' }).click();
  await expect(stale.getByRole('heading', { name: 'Monthly report' })).toBeVisible();
  console.log('PASS recovery: fresh lazy type retries and loads once the chunk is reachable');
  await stale.close();

  // Preload: hovering the button starts the download before the click.
  const hover = await browser.newPage();
  let preloads = 0;
  await hover.route(/\/assets\/ReportPanel-[^/]+\.js$/, (route) => {
    preloads += 1;
    return route.continue();
  });
  await hover.goto(`${origin}/?preload`);
  assert.equal(preloads, 0, 'Nothing loads before the pointer arrives');
  await hover.getByRole('button', { name: 'Show report' }).hover();
  await expect.poll(() => preloads).toBe(1);
  await hover.getByRole('button', { name: 'Show report' }).click();
  await expect(hover.getByRole('heading', { name: 'Monthly report' })).toBeVisible();
  assert.equal(preloads, 1, 'Click and hover share one request');
  console.log('PASS preload: hover starts one shared download');
  await hover.close();

  // Transition: the old report stays visible while the new chunk is pending.
  const sw = await browser.newPage();
  let openGate: () => void = () => {};
  const quarterlyGate = new Promise<void>((resolve) => { openGate = resolve; });
  await sw.route(/\/assets\/QuarterlyPanel-[^/]+\.js$/, async (route) => {
    await quarterlyGate;
    await route.continue();
  });
  await sw.goto(`${origin}/?switch`);
  await expect(sw.getByRole('heading', { name: 'Monthly report' })).toBeVisible();
  await sw.getByRole('button', { name: 'Quarterly' }).click();
  await sw.waitForTimeout(300);
  await expect(sw.getByRole('heading', { name: 'Monthly report' })).toBeVisible();
  await expect(sw.getByText('Loading report...')).toHaveCount(0);
  openGate();
  await expect(sw.getByRole('heading', { name: 'Quarterly report' })).toBeVisible();
  console.log('PASS transition: old report stays visible, no fallback during the switch');
  await sw.close();
} finally {
  await browser?.close();
  await new Promise<void>((resolve, reject) => {
    server.httpServer.close((error) => error ? reject(error) : resolve());
  });
}
