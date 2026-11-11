// Run from the repository root while lab.py is serving on port 18765.
// This check uses the repository's Playwright package and an installed Chrome.
import assert from 'node:assert/strict';
import { mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const scratch = fileURLToPath(new URL('./.browser-check/', import.meta.url));
mkdirSync(scratch, { recursive: true });
process.env.TMPDIR = scratch;
const browser = await chromium.launchPersistentContext(`${scratch}/profile`, {
  channel: 'chrome',
  headless: true,
  downloadsPath: scratch,
});

try {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('http://127.0.0.1:18765/docs/');
    await page.locator('.opblock-summary').waitFor({ timeout: 45000 });
    await page.locator('.opblock-summary').click();
    await page.getByRole('button', { name: 'Try it out', exact: true }).click();
    const pending = page.waitForResponse(
      (response) => response.url() === 'http://127.0.0.1:18765/status',
    );
    await page.getByRole('button', { name: 'Execute', exact: true }).click();
    const response = await pending;
    assert.equal(response.status(), 200);
    assert.deepEqual(await response.json(), { state: 'ready' });
    console.log(`Swagger UI at ${width}px: Execute returned 200 with state=ready`);

    await page.goto('http://127.0.0.1:18765/redoc/');
    await page.getByText('Read service readiness', { exact: true }).first().waitFor({ timeout: 45000 });
    for (const theme of ['light', 'dark']) {
      await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme);
      assert.ok((await page.locator('body').innerText()).includes('Read service readiness'));
      console.log(`Redoc CE at ${width}px in ${theme}: operation rendered`);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  rmSync(scratch, { recursive: true, force: true });
}
