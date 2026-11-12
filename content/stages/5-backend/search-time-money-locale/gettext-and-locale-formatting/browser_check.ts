/**
 * Author QA. Start an SE Academy dev/preview server before running this file.
 * From the repository root:
 * LESSON_BASE_URL=http://127.0.0.1:4321 node content/stages/5-backend/search-time-money-locale/gettext-and-locale-formatting/browser_check.ts
 * Screenshots stay beside this file in browser-review/ for human inspection.
 */
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, expect } from '@playwright/test';

const output = new URL('./browser-review/', import.meta.url);
await mkdir(output, { recursive: true });
const base = process.env.LESSON_BASE_URL ?? 'http://127.0.0.1:4321';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(new URL('/learn/5-backend/search-time-money-locale/gettext-and-locale-formatting/', base).href);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Translating text with gettext');
  await expect(page.locator('h2')).toHaveCount(17);

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const theme of ['light', 'dark']) {
      await page.evaluate((value) => {
        document.documentElement.dataset.theme = value;
        window.dispatchEvent(new CustomEvent('sea:prefs-change'));
      }, theme);
      const diagrams = page.locator('[data-mermaid]');
      await expect(diagrams).toHaveCount(4);
      for (let i = 0; i < await diagrams.count(); i += 1) {
        const diagram = diagrams.nth(i);
        await diagram.scrollIntoViewIfNeeded();
        await expect(diagram.locator('[data-mermaid-render] svg')).toBeVisible();
        await diagram.screenshot({ path: fileURLToPath(new URL(`${width}-${theme}-diagram-${i + 1}.png`, output)) });
      }
      await page.locator('#code-laboratory').scrollIntoViewIfNeeded();
      await page.screenshot({ path: fileURLToPath(new URL(`${width}-${theme}-laboratory.png`, output)) });
      const fullWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(fullWidth <= width, `Page overflows at ${width}px in ${theme}: ${fullWidth}px`);
      console.log(`${width}px ${theme}: four diagrams render; no horizontal page overflow`);
    }
  }

  const stepper = page.locator('[data-stepper]');
  await expect(stepper.locator('[data-stepper-count]')).toHaveText('Step 1 of 3');
  await stepper.locator('[data-stepper-next]').click();
  await expect(stepper.locator('[data-stepper-count]')).toHaveText('Step 2 of 3');
  await stepper.locator('[data-stepper-next]').click();
  await expect(stepper.locator('[data-stepper-count]')).toHaveText('Step 3 of 3');
  await stepper.locator('[data-stepper-prev]').click();
  await expect(stepper.locator('[data-stepper-count]')).toHaveText('Step 2 of 3');
  await page.getByRole('button', { name: 'Run Python code (A template before a value)', exact: true }).click();
  await expect(page.getByText('Matches expected', { exact: true }).first()).toBeVisible({ timeout: 60000 });
  assert.deepEqual(errors, [], 'Browser JavaScript errors');
  console.log('Stepper and runnable cell pass. Inspect browser-review screenshots for legibility.');
} finally {
  await browser.close();
}
