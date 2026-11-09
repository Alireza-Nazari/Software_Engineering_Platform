// Dev helper (not a test): screenshots of the runner UI in both themes at 1440 and 390 px.
//   node tests/e2e/runners/shots.mjs http://localhost:4418 <outdir> [path] [action]
// action: "cell" runs the first runnable cell; "playground" runs the playground.
import { chromium } from 'playwright';

const [base = 'http://localhost:4418', out = '.', path = '/learn/1-python/basics/mutability-and-aliasing/', action = 'cell'] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome' });
for (const theme of ['light', 'dark']) {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.addInitScript((t) => {
      try {
        localStorage.setItem('sea:theme', t);
      } catch {}
    }, theme);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(base + path);
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    if (action === 'cell') {
      const cell = page.locator('.rc').first();
      await cell.scrollIntoViewIfNeeded();
      await cell.getByRole('button', { name: /^Run/ }).click();
      await cell.locator('[data-phase="done"]').or(page.locator('.rc[data-phase="done"]').first()).first().waitFor({ timeout: 60000 });
      await cell.evaluate((el) => el.scrollIntoView({ block: 'start' }));
      await page.evaluate(() => window.scrollBy(0, -80));
    } else if (action === 'playground') {
      await page.waitForSelector('[data-playground-ready]', { timeout: 20000 });
      await page.getByRole('button', { name: 'Run', exact: true }).click();
      await page.waitForSelector('[data-run-phase="done"], [data-run-phase="input"]', { timeout: 60000 });
    } else if (action.startsWith('eval:')) {
      await page.evaluate(action.slice(5));
      await page.waitForTimeout(1500);
    }
    await page.waitForTimeout(300);
    const file = `${out}/${action.replace(/[^a-z]/g, '')}-${theme}-${width}.png`;
    await page.screenshot({ path: file });
    console.log(file, errors.length ? `errors: ${errors.join(' | ')}` : 'no console errors');
    await page.close();
  }
}
await browser.close();
