/**
 * Offline end-to-end suite (SPEC Part 12 / Part 13): installs the service worker online,
 * downloads a stage, then disables the network for the whole browser context and checks that
 * the academy keeps working — every route, downloaded lessons, the /offline/ fallback, search,
 * a Python cell, a quiz, notes and progress export — with zero requests to other origins.
 *
 * Runs against the production build (`npm run build`, served by `astro preview`; the service
 * worker does not exist in dev). Features owned by other teams that are not merged yet are
 * marked test.fixme with the reason, so the suite stays green and lists what is missing.
 * Owner: offline.
 */
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { ROUTES } from '../../../src/config/nav';

const GOLDEN = '/learn/1-python/basics/mutability-and-aliasing/';
const STAGE_KEY = 'stage:1';

test.describe.configure({ mode: 'serial' });

let context: BrowserContext;
let page: Page;
const foreignRequests: string[] = [];

async function waitForWorker(p: Page) {
  await p.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 120_000 });
}

test.beforeAll(async ({ browser, baseURL }) => {
  test.setTimeout(180_000);
  context = await browser.newContext({ baseURL });
  page = await context.newPage();
  const origin = new URL(baseURL!).origin;
  context.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) foreignRequests.push(u);
  });
  await page.goto('/');
  await waitForWorker(page);
});

test.afterAll(async () => {
  await context?.close();
});

test('the service worker installs the app shell and the runtimes', async () => {
  const names = await page.evaluate(() => caches.keys());
  expect(names.some((n) => n.startsWith('sea-v1-app-'))).toBe(true);
  expect(names).toContain('sea-v1-pkg-runtime:pyodide');
  await expect(page.locator('[data-offline-indicator]')).toHaveAttribute('data-status', 'ready');
});

test('a stage downloads from the offline manager with progress to "Available offline"', async () => {
  test.setTimeout(120_000);
  await page.goto('/offline/');
  const row = page.locator(`[data-package="${STAGE_KEY}"]`);
  await expect(row).toBeVisible();
  const state = await row.getAttribute('data-package-state');
  if (state !== 'ready') {
    await row.getByRole('button', { name: /^(Download|Resume|Update) / }).click();
  }
  await expect(row).toHaveAttribute('data-package-state', 'ready', { timeout: 90_000 });
  await expect(row.getByText('Available offline')).toBeVisible();
});

test.describe('with the network disabled', () => {
  test.beforeAll(async () => {
    await context.setOffline(true);
  });
  test.afterAll(async () => {
    await context.setOffline(false);
  });

  test('every navigation route renders from the cache', async () => {
    test.setTimeout(120_000);
    for (const r of ROUTES) {
      const res = await page.goto(r.path);
      expect(res?.ok(), r.path).toBe(true);
      await expect(page.locator('h1').first(), r.path).toBeVisible();
      if (r.key !== 'offline') await expect(page, r.path).not.toHaveTitle(/Not available offline/);
    }
    await expect(page.locator('[data-offline-indicator]')).toHaveAttribute('data-online', 'false');
  });

  test('stage overviews are part of the shell', async () => {
    for (const dir of ['0-environment', '1-python', '9-practice']) {
      await page.goto(`/learn/${dir}/`);
      await expect(page).not.toHaveTitle(/Not available offline/);
      await expect(page.locator('h1').first()).toBeVisible();
    }
  });

  test('lessons of a downloaded stage open; others show the offline page', async () => {
    await page.goto(GOLDEN);
    await expect(page).not.toHaveTitle(/Not available offline/);
    await expect(page.locator('h1').first()).toBeVisible();

    await page.goto('/learn/2-dsa/');
    const lessonHref = await page.evaluate(async () => {
      const m = await (await fetch('/offline-manifest.json')).json();
      const pkg = m.packages.find((p: { key: string }) => p.key === 'stage:2');
      return '/' + pkg.files.find((f: { u: string }) => f.u.split('/').length > 4).u;
    });
    await page.goto(lessonHref);
    await expect(page).toHaveTitle(/Not available offline/);
    await expect(page.getByRole('heading', { name: 'This page is not saved on this device yet' })).toBeVisible();
    await expect(page.locator('[data-offline-url]')).toBeVisible();
  });

  test('full-text search index works offline', async () => {
    await page.goto('/search/');
    const count = await page.evaluate(async () => {
      const pf = await import(/* @vite-ignore */ `${'/pagefind'}/pagefind.js`);
      await pf.init?.();
      const r = await pf.search('python');
      return r.results.length;
    });
    expect(count).toBeGreaterThan(0);
  });

  test('runs a Python cell', async () => {
    test.setTimeout(120_000);
    await page.goto(GOLDEN);
    const cell = page.locator('.runnable').first();
    if ((await cell.count()) === 0) test.fixme(true, 'runnable cells not on the golden lesson (runners team)');
    // Cells hydrate when visible (client:visible).
    await cell.scrollIntoViewIfNeeded();
    await page.waitForSelector('astro-island:has(.runnable):not([ssr])', { timeout: 30_000 });
    await cell.getByRole('button', { name: /Run Python/i }).click();
    // Real program output: streamed spans inside the output pane (the "Expected output" pane is separate).
    await expect(cell.locator('.rc-out [data-stream="stdout"]').first()).toContainText('[1, 2, 3, 4]', { timeout: 90_000 });
  });

  test('takes a quiz', async () => {
    await page.goto(GOLDEN);
    const quiz = page.locator('.quiz').first();
    if ((await quiz.count()) === 0) test.fixme(true, 'quiz island not on the golden lesson (review team)');
    await quiz.scrollIntoViewIfNeeded();
    await page.waitForSelector('astro-island:has(.quiz):not([ssr])', { timeout: 30_000 });
    const fieldsets = quiz.locator('fieldset');
    const n = await fieldsets.count();
    for (let i = 0; i < n; i++) await fieldsets.nth(i).locator('input').first().check();
    const submit = quiz.getByRole('button', { name: /check|submit/i }).first();
    if ((await submit.count()) === 0) test.fixme(true, 'quiz has no submit button yet (review team)');
    await submit.click();
    await expect(quiz.getByRole('status')).toContainText(/correct/i);
  });

  test('writes a note', async () => {
    await page.goto(GOLDEN);
    const notes = page.getByRole('button', { name: /^Notes/ });
    await notes.scrollIntoViewIfNeeded();
    await page.waitForSelector('astro-island:has(button:text-matches("^Notes")):not([ssr])', { timeout: 30_000, state: 'attached' });
    await notes.click();
    await page.getByRole('button', { name: 'New note at this section' }).click();
    await page.getByLabel('Note title').fill('Offline note');
    await page.getByLabel('Note (Markdown)').fill('Offline note: b = a binds a second name to the same list.');
    await expect(page.getByRole('status').filter({ hasText: 'Saved on this device' })).toBeVisible({ timeout: 5000 });
    await page.getByRole('button', { name: 'Close notebook' }).click();
    await page.goto('/knowledge/');
    await expect(page.getByRole('button', { name: /Offline note/ })).toBeVisible();
  });

  test('exports progress', async () => {
    await page.goto('/settings/#backup');
    const exportBtn = page.getByRole('button', { name: 'Download backup' });
    if ((await exportBtn.count()) === 0) test.fixme(true, 'backup export not merged yet (data team)');
    // The button lives in an island: clicking before it hydrates does nothing.
    await exportBtn.scrollIntoViewIfNeeded();
    await page.waitForSelector('astro-island:has(button:text("Download backup")):not([ssr])', { timeout: 30_000, state: 'attached' });
    const [download] = await Promise.all([page.waitForEvent('download'), exportBtn.click()]);
    expect(download.suggestedFilename()).toMatch(/\.json$/);
  });

  test('reviews a card', async () => {
    await page.goto('/review/');
    await page.getByRole('button', { name: 'Start review' }).click();
    await page.getByRole('button', { name: /Show answer/ }).click();
    await expect(page.locator('.review-card .review-answer')).toBeVisible();
    await page.keyboard.press('3');
    await expect(page.locator('.review-count[data-kind="learning"]')).toContainText('1');
  });
});

test('no request ever left the origin', () => {
  expect(foreignRequests).toEqual([]);
});
