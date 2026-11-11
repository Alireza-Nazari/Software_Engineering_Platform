// Author review: run against an Academy dev server, then inspect the screenshots.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const output = new URL('./render-checks/', import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const width of [1440, 390]) {
    for (const theme of ['light', 'dark']) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const response = await page.goto(
        process.argv[2] ?? 'http://127.0.0.1:4329/learn/5-backend/django/django-auth/',
        { waitUntil: 'networkidle' },
      );
      assert.equal(response?.status(), 200);
      await page.evaluate((value) => {
        document.documentElement.dataset.theme = value;
        window.dispatchEvent(new CustomEvent('sea:prefs-change'));
      }, theme);
      await page.locator('#diagrams-and-flows').scrollIntoViewIfNeeded();
      const stepper = page.locator('[data-stepper]');
      for (let step = 1; step <= 2; step++) {
        const diagram = stepper.locator('[data-step]:not([data-hidden]) [data-mermaid]');
        await diagram.scrollIntoViewIfNeeded();
        await diagram.locator('svg').waitFor();
        const widths = await page.evaluate(() => ({
          viewport: innerWidth,
          page: document.documentElement.scrollWidth,
        }));
        assert.ok(widths.page <= widths.viewport, JSON.stringify(widths));
        await page.screenshot({
          path: fileURLToPath(new URL(`${width}-${theme}-step-${step}.png`, output)),
        });
        if (step === 1) await stepper.locator('[data-stepper-next]').click();
      }
      console.log(`PASS: ${width}px ${theme}; both steps rendered; no page overflow`);
      await page.close();
    }
  }
} finally {
  await browser.close();
}
