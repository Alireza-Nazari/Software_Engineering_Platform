/**
 * Browser acceptance checks for this lesson. Start `npm run dev` first, then run:
 * node content/stages/5-backend/fastapi/response-models/check_render.ts
 * Optionally pass a different server origin as the first argument.
 * Screenshots need a human review for text and diagram legibility.
 */
import { strict as assert } from 'node:assert';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect } from '@playwright/test';

const origin = process.argv[2] ?? 'http://127.0.0.1:4321';
const url = new URL('/learn/5-backend/fastapi/response-models/', origin).href;
const output = join(dirname(fileURLToPath(import.meta.url)), '.render-check');
const browser = await chromium.launch();

try {
  await mkdir(output, { recursive: true });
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
      const response = await page.goto(url);
      assert.equal(response?.status(), 200);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

      const diagrams = page.locator('[data-mermaid]');
      await expect(diagrams).toHaveCount(4);
      for (let i = 0; i < 4; i++) {
        const diagram = diagrams.nth(i);
        await diagram.scrollIntoViewIfNeeded();
        await expect(diagram).toHaveAttribute('data-state', 'ready', { timeout: 30_000 });
        await expect(diagram.locator('svg')).toBeVisible();
        await diagram.screenshot({ path: join(output, `${width}-${theme}-diagram-${i + 1}.png`) });
      }

      const stepper = page.locator('[data-stepper]');
      await expect(stepper).toHaveAttribute('data-enhanced', 'true');
      for (let step = 1; step <= 3; step++) {
        await expect(stepper.locator('[data-stepper-count]')).toHaveText(`Step ${step} of 3`);
        await expect(stepper.locator('[data-step]:not([data-hidden])')).toHaveCount(1);
        await stepper.screenshot({ path: join(output, `${width}-${theme}-step-${step}.png`) });
        if (step < 3) await stepper.locator('[data-stepper-next]').click();
      }
      await expect(stepper.locator('[data-stepper-next]')).toBeDisabled();
      await stepper.locator('[data-stepper-prev]').click();
      await expect(stepper.locator('[data-stepper-count]')).toHaveText('Step 2 of 3');
      await stepper.locator('[data-step]:not([data-hidden]) .step-title').focus();
      await page.keyboard.press('ArrowLeft');
      await expect(stepper.locator('[data-stepper-count]')).toHaveText('Step 1 of 3');

      for (const id of ['nested-public-events', 'repair-custom-response']) {
        const exercise = page.locator(`#exercise-${id}`);
        await exercise.scrollIntoViewIfNeeded();
        await expect(exercise.locator('.exercise-code')).toContainText('from fastapi import');
        await expect(exercise.getByRole('button', { name: 'Run tests', exact: true })).toHaveCount(0);
        const submit = exercise.getByRole('button', { name: 'Submit and compare', exact: true });
        await expect(submit).toBeDisabled();
        await exercise.locator('textarea').fill('Local attempt and checker results for comparison.');
        await submit.click();
        await expect(exercise.getByText('Reference solution', { exact: true })).toBeVisible();
        await expect(exercise.getByRole('button', { name: 'I got it', exact: true })).toBeVisible();
      }

      const overflow = await page.evaluate(() =>
        document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      );
      assert.equal(overflow, false, `${width}px ${theme}: horizontal page overflow`);
      assert.deepEqual(errors, [], `${width}px ${theme}: browser errors`);
      await page.screenshot({ path: join(output, `${width}-${theme}-page.png`), fullPage: true });
      console.log(`PASS ${width}px ${theme}: diagrams, Stepper, local exercise submission, and page width`);
      await context.close();
    }
  }
  console.log(`Inspect the screenshots in ${output} for legibility.`);
} finally {
  await browser.close();
}
