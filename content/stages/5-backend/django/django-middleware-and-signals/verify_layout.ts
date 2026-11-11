/** Run against the academy dev server; see verification.txt. */
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, expect } from '@playwright/test';

const artifacts = fileURLToPath(new URL('./.layout-checks/', import.meta.url));
await mkdir(artifacts, { recursive: true });
process.env.TMPDIR = artifacts;
const url = process.env.LESSON_URL ??
  'http://127.0.0.1:4321/learn/5-backend/django/django-middleware-and-signals/';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const width of [1440, 390]) {
    for (const theme of ['light', 'dark'] as const) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(url, { waitUntil: 'networkidle' });
      await expect(page.locator('article h2')).toHaveCount(17);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      for (const diagram of await page.locator('[data-mermaid]').all()) {
        await diagram.scrollIntoViewIfNeeded();
        await expect(diagram.locator('[data-mermaid-render] svg')).toBeVisible({ timeout: 30000 });
      }
      const stepper = page.locator('[data-stepper]');
      await stepper.scrollIntoViewIfNeeded();
      await expect(stepper).toHaveAttribute('data-enhanced', 'true');
      for (let i = 1; i < 3; i++) await stepper.locator('[data-stepper-next]').click();
      await expect(stepper.locator('[data-stepper-next]')).toBeDisabled();
      await stepper.locator('[data-stepper-prev]').click();
      const cell = page.locator('.runnable.rc').first();
      await cell.scrollIntoViewIfNeeded();
      await cell.locator('.rc-run').click();
      await expect(cell.locator('.rc-output')).toContainText('Matches expected', { timeout: 60000 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflow).toBe(false);
      expect(errors).toEqual([]);
      await page.screenshot({ path: `${artifacts}/${width}-${theme}.png`, fullPage: true });
      console.log(`${width}px ${theme}: sections, diagrams, stepper, runnable cell, and width checks passed`);
      await context.close();
    }
  }
} finally {
  await browser.close();
}
console.log('Inspect the four screenshots for text and diagram readability.');
