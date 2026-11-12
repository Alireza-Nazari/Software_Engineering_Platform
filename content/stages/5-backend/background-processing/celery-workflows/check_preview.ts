/** Run after starting the site with `npm run dev`, outside a browser-blocking sandbox. */
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const outputDir = new URL('./.verify/', import.meta.url);
await mkdir(outputDir, { recursive: true });
process.env.TMPDIR = fileURLToPath(outputDir);
const base = process.env.LESSON_PREVIEW_URL ?? 'http://127.0.0.1:4321';
const path = '/learn/5-backend/background-processing/celery-workflows/';
const browser = await chromium.launch({ headless: true });

try {
  for (const width of [1440, 390]) {
    for (const theme of ['light', 'dark'] as const) {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        colorScheme: theme,
      });
      await context.addInitScript((value) => localStorage.setItem('sea:theme', value), theme);
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const response = await page.goto(base + path, { timeout: 60000 });
      assert.equal(response?.status(), 200);
      await page.locator('h1').filter({ hasText: 'Celery workflows' }).waitFor();

      const diagrams = page.locator('[data-mermaid]');
      assert.equal(await diagrams.count(), 5);
      for (const diagram of await diagrams.all()) {
        await diagram.scrollIntoViewIfNeeded();
        await diagram.locator('svg').waitFor({ timeout: 60000 });
        assert.equal(await diagram.getAttribute('data-state'), 'ready');
      }

      const stepper = page.locator('[data-stepper]');
      await stepper.scrollIntoViewIfNeeded();
      await stepper.locator('[data-stepper-next]').click();
      assert.equal(await stepper.locator('[data-stepper-count]').textContent(), 'Step 2 of 3');
      await stepper.locator('[data-stepper-next]').click();
      assert.equal(await stepper.locator('[data-stepper-count]').textContent(), 'Step 3 of 3');

      const cell = page.locator('.runnable');
      await cell.scrollIntoViewIfNeeded();
      await cell.getByRole('button', { name: /^Run Python code/ }).click();
      await cell.locator('text=Matches the expected output.').first().waitFor({ timeout: 60000 });
      const dimensions = await page.evaluate(() => ({
        viewport: innerWidth,
        document: document.documentElement.scrollWidth,
      }));
      assert.ok(dimensions.document <= dimensions.viewport + 1, JSON.stringify(dimensions));
      assert.deepEqual(errors, []);
      await page.screenshot({ path: fileURLToPath(new URL(`${width}-${theme}.png`, outputDir)), fullPage: true });
      console.log(`${width}px ${theme}: diagrams, stepper, runnable cell, and page width passed`);
      await context.close();
    }
  }
} finally {
  await browser.close();
}
