// Requires an already running repository preview. All screenshots stay in this lesson.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const artifacts = new URL('.verification/browser/', import.meta.url);
const url = process.argv[2] ?? 'http://127.0.0.1:4321/learn/5-backend/react/useeffect/';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
try {
  mkdirSync(artifacts, { recursive: true });
  for (const width of [1440, 390]) {
    for (const theme of ['light', 'dark'] as const) {
      const page = await browser.newPage({ viewport: { width, height: 960 }, colorScheme: theme });
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      const response = await page.goto(url, { waitUntil: 'networkidle' });
      assert.equal(response?.status(), 200, 'Lesson preview must exist');
      await page.evaluate(theme => document.documentElement.dataset.theme = theme, theme);
      await page.getByRole('heading', { name: 'Diagrams and flows', exact: true }).scrollIntoViewIfNeeded();
      await page.screenshot({ path: fileURLToPath(new URL(`diagrams-${width}-${theme}.png`, artifacts)) });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Page overflows horizontally');
      assert.deepEqual(errors, [], 'Browser runtime errors');
      await page.screenshot({ path: fileURLToPath(new URL(`lesson-${width}-${theme}.png`, artifacts)), fullPage: true });
      console.log(`${width}px ${theme}: loaded, no horizontal page overflow, screenshots saved`);
      await page.close();
    }
  }
} finally {
  await browser.close();
}
