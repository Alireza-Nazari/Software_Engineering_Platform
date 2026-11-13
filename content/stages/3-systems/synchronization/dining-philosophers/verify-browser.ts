// Run from the repository root with Node 22.23.4+ and the installed Playwright browser.
// All generated preview files and screenshots stay inside this lesson's .preview folder.
import assert from 'node:assert/strict';
import { mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type BrowserContext } from 'playwright';

const repo = process.cwd();
const lesson = resolve(repo, 'content/stages/3-systems/synchronization/dining-philosophers');
const preview = resolve(lesson, '.preview');
const screenshots = resolve(preview, 'screenshots');
await mkdir(screenshots, { recursive: true });
process.env.ASTRO_TELEMETRY_DISABLED = '1';
process.env.ASTRO_DISABLE_UPDATE_CHECK = '1';
process.env.SEA_CONTENT_DIR = resolve(repo, 'content/stages');
process.env.SEA_PROJECTS_DIR = resolve(repo, 'content/projects');
process.env.TMPDIR = preview;

const { dev } = await import('astro');
const { default: config } = await import(pathToFileURL(resolve(repo, 'astro.config.mjs')).href);
const server = await dev({
  ...config,
  configFile: false,
  root: preview,
  srcDir: resolve(repo, 'src'),
  publicDir: resolve(repo, 'public'),
  cacheDir: resolve(preview, 'cache'),
  outDir: resolve(preview, 'dist'),
  server: { host: '127.0.0.1', port: 4329 },
  vite: {
    ...config.vite,
    cacheDir: resolve(preview, 'vite'),
    server: { fs: { allow: [repo] }, strictPort: true },
  },
});

let context: BrowserContext | undefined;
try {
  const url = 'http://127.0.0.1:4329/learn/3-systems/synchronization/dining-philosophers/';
  const preflight = await fetch(url);
  assert.equal(preflight.status, 200);
  const html = await preflight.text();
  assert.match(html, /Reservation and cleanup limits/);
  console.log('PASS: lesson MDX compiles and the local route returns HTTP 200');
  context = await chromium.launchPersistentContext(resolve(preview, 'browser'), {
    headless: true,
    viewport: { width: 1440, height: 1000 },
    downloadsPath: resolve(preview, 'downloads'),
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const response = await page.goto(
    url,
    { waitUntil: 'networkidle', timeout: 60_000 },
  );
  assert.equal(response?.status(), 200);
  assert.equal(await page.locator('main h2').count(), 17);
  const diagrams = page.locator('[data-mermaid]');
  assert.equal(await diagrams.count(), 5);

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const theme of ['light', 'dark']) {
      await page.evaluate((chosenTheme) => {
        document.documentElement.dataset.theme = chosenTheme;
        window.dispatchEvent(new CustomEvent('sea:prefs-change'));
      }, theme);
      for (let i = 0; i < await diagrams.count(); i++) {
        const diagram = diagrams.nth(i);
        await diagram.scrollIntoViewIfNeeded();
        await diagram.locator('svg').waitFor({ timeout: 30_000 });
        await page.waitForFunction(() =>
          !document.querySelector('[data-mermaid][data-state="loading"]'),
        );
        assert.equal(await diagram.getAttribute('data-state'), 'ready');
        await diagram.screenshot({ path: resolve(screenshots, `diagram-${i}-${width}-${theme}.png`) });
      }
      assert.equal(await page.locator('[data-mermaid][data-state="error"]').count(), 0);
      const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(pageWidth <= width, `Horizontal page overflow: ${width}px ${theme}`);
      const stepper = page.locator('[data-stepper]');
      await stepper.scrollIntoViewIfNeeded();
      await stepper.screenshot({ path: resolve(screenshots, `stepper-${width}-${theme}.png`) });
      console.log(`PASS: ${width}px ${theme}, all diagrams rendered, no page overflow`);
    }
  }

  const next = page.locator('[data-stepper-next]');
  for (let step = 1; step < 7; step++) {
    await next.click();
    assert.equal(await page.locator('[data-stepper-count]').innerText(), `Step ${step + 1} of 7`);
  }
  for (const cell of await page.locator('.runnable[data-lang="python"]').all()) {
    await cell.scrollIntoViewIfNeeded();
    await cell.getByRole('button', { name: /^Run Python code/ }).click();
    await cell.getByText('Matches expected', { exact: true }).waitFor({ timeout: 60_000 });
  }
  assert.deepEqual(errors, []);
  console.log('PASS: every step and runnable cell; inspect the saved screenshots for legibility.');
  console.log(screenshots);
} finally {
  await context?.close();
  await server.stop();
  await rm(resolve(preview, 'browser'), { recursive: true, force: true });
}
