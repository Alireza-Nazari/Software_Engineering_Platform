/** Author review: run from the repository root with Node 22.23.4+ and Chrome installed.
 * All generated files stay in this lesson's .visual-review directory.
 * Inspect the saved screenshots for legibility after the automated checks pass.
 */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, realpathSync, symlinkSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, expect } from '@playwright/test';

const lesson = dirname(fileURLToPath(import.meta.url));
const repo = resolve(lesson, '../../../../..');
const work = resolve(lesson, '.visual-review');
const root = resolve(work, 'preview');
mkdirSync(resolve(root, 'public/runtimes'), { recursive: true });
for (const name of readdirSync(resolve(repo, 'public'))) {
  const target = resolve(root, 'public', name);
  if (!existsSync(target)) symlinkSync(resolve(repo, 'public', name), target);
}
const runtime = resolve(root, 'public/runtimes/pyodide');
if (!existsSync(runtime)) symlinkSync(resolve(repo, 'node_modules/pyodide'), runtime);

process.env.ASTRO_TELEMETRY_DISABLED = '1';
process.env.TMPDIR = work;
process.env.SEA_CONTENT_DIR = resolve(repo, 'content/stages');
process.env.SEA_PROJECTS_DIR = resolve(repo, 'content/projects');
const { dev } = await import('astro');
const { default: base } = await import(pathToFileURL(resolve(repo, 'astro.config.mjs')).href);
const server = await dev({
  ...base,
  root,
  configFile: false,
  srcDir: relative(root, resolve(repo, 'src')),
  publicDir: './public',
  cacheDir: '../astro-cache',
  outDir: '../dist',
  vite: {
    ...base.vite,
    cacheDir: resolve(work, 'vite-cache'),
    server: { fs: { allow: [repo, realpathSync(resolve(repo, 'node_modules'))] } },
  },
  server: { host: '127.0.0.1', port: 4326 },
});

try {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const url = `http://127.0.0.1:${server.address.port}/learn/5-backend/django/drf-auth-permissions-throttling/`;
    const response = await page.goto(url, { waitUntil: 'networkidle' });
    assert.equal(response?.status(), 200);
    await expect(page.locator('h2')).toHaveCount(17);

    const stepper = page.locator('[data-stepper]');
    await stepper.scrollIntoViewIfNeeded();
    for (let step = 1; step <= 4; step++) {
      await expect(stepper.locator('[data-stepper-count]')).toHaveText(`Step ${step} of 4`);
      if (step < 4) await stepper.locator('[data-stepper-next]').click();
    }
    for (let step = 4; step > 1; step--) await stepper.locator('[data-stepper-prev]').click();

    const run = page.getByRole('button', { name: /^Run Python code/ }).first();
    await run.scrollIntoViewIfNeeded();
    await run.click();
    await expect(page.getByText('Matches expected', { exact: true })).toBeVisible({ timeout: 60000 });

    for (const width of [1440, 390]) {
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 1000 });
        await page.evaluate(value => {
          document.documentElement.dataset.theme = value;
          window.dispatchEvent(new CustomEvent('sea:prefs-change'));
        }, theme);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: resolve(work, `${width}-${theme}-top.png`) });
        const diagrams = page.locator('[data-mermaid]');
        await expect(diagrams).toHaveCount(4);
        for (let i = 0; i < 4; i++) {
          const diagram = diagrams.nth(i);
          await diagram.scrollIntoViewIfNeeded();
          await expect(diagram).toHaveAttribute('data-state', 'ready', { timeout: 30000 });
          await diagram.screenshot({ path: resolve(work, `${width}-${theme}-diagram-${i + 1}.png`) });
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        assert.equal(overflow, false, `Page overflow at ${width}px in ${theme} theme`);
        console.log(`${width}px ${theme}: diagrams render and page fits.`);
      }
    }
    assert.deepEqual(errors, []);
    console.log('Stepper and Python cell passed. Inspect screenshots in the lesson .visual-review directory.');
  } finally {
    await browser.close();
  }
} finally {
  await server.stop();
}
