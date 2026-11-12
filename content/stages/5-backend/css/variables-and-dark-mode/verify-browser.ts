/** Browser verification for the HTML fences and CSS exercises beside this file.
 * Run from the repository with its installed Playwright dependency. No server or
 * network access is needed: a routed HTTP origin makes storage deterministic.
 * All temporary browser files stay inside this lesson and are removed on exit.
 */
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import YAML from 'yaml';

const lessonDir = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(lessonDir, 'index.mdx'), 'utf8');
const requested = process.argv[2] ?? 'all';
const names = ['minimal', 'scoped', 'fallbacks', 'theme', 'exercises'];
assert(names.includes(requested) || requested === 'all', `Choose all or ${names.join(', ')}.`);

function example(name: string): string {
  const pattern = new RegExp('```html title="' + name + '\\.html"\\n([\\s\\S]*?)\\n```');
  const match = source.match(pattern);
  assert(match, `Missing HTML example: ${name}`);
  return match[1];
}

async function fixture(
  browser: Browser,
  html: string,
  system: 'light' | 'dark' = 'light',
  saved?: string,
  blockedStorage = false,
  javaScriptEnabled = true,
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ colorScheme: system, javaScriptEnabled });
  await context.route('**/*', async (route) => {
    if (route.request().url() === 'http://lesson.test/') {
      await route.fulfill({ contentType: 'text/html', body: html });
    } else {
      await route.abort();
    }
  });
  if (saved !== undefined) {
    await context.addInitScript((value) => {
      if (localStorage.getItem('lesson-theme') === null) {
        localStorage.setItem('lesson-theme', value);
      }
    }, saved);
  }
  if (blockedStorage) {
    await context.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() { throw new DOMException('Storage unavailable in this test', 'SecurityError'); },
      });
    });
  }
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://lesson.test/');
  assert.deepEqual(errors, [], 'The example must load without uncaught script errors.');
  return { context, page };
}

async function color(page: Page, selector: string): Promise<string> {
  return page.locator(selector).evaluate((element) => getComputedStyle(element).color);
}

const palettes = {
  light: { background: 'rgb(255, 255, 255)', text: 'rgb(23, 32, 51)', scheme: 'light' },
  dark: { background: 'rgb(23, 32, 51)', text: 'rgb(243, 244, 246)', scheme: 'dark' },
};

async function cardValues(page: Page) {
  return page.locator('.card').evaluate((element) => {
    const style = getComputedStyle(element);
    return { background: style.backgroundColor, text: style.color, scheme: style.colorScheme };
  });
}

async function verifyMinimal(browser: Browser) {
  const { context, page } = await fixture(browser, example('minimal'));
  for (const id of ['first', 'second']) {
    const actual = await color(page, `#${id}`);
    assert.equal(actual, 'rgb(18, 52, 86)');
    console.log(`minimal ${id}: ${actual}`);
  }
  await page.evaluate(() => document.documentElement.style.setProperty('--ink', '#006644'));
  assert.equal(await color(page, '#first'), 'rgb(0, 102, 68)');
  assert.equal(await color(page, '#second'), 'rgb(0, 102, 68)');
  console.log('minimal: both consumers follow a root update');
  await context.close();
}

async function verifyScoped(browser: Browser) {
  const { context, page } = await fixture(browser, example('scoped'));
  const inside = await color(page, '#inside');
  const outside = await color(page, '#outside');
  assert.equal(inside, 'rgb(0, 102, 68)');
  assert.equal(outside, 'rgb(18, 52, 86)');
  console.log(`scoped inside: ${inside}; outside: ${outside}`);
  await context.close();
}

async function verifyFallbacks(browser: Browser) {
  const { context, page } = await fixture(browser, example('fallbacks'));
  const missing = await color(page, '#missing');
  const invalid = await color(page, '#invalid');
  assert.equal(missing, 'rgb(0, 0, 128)');
  assert.equal(invalid, 'rgb(18, 52, 86)');
  console.log(`fallbacks missing: ${missing}; invalid: ${invalid}`);
  await page.locator('#invalid').evaluate((element: HTMLElement) => {
    element.style.setProperty('--ink', '#006644');
  });
  const repaired = await color(page, '#invalid');
  assert.equal(repaired, 'rgb(0, 102, 68)');
  console.log(`fallbacks repaired: ${repaired}`);
  await context.close();
}

async function verifyTheme(browser: Browser) {
  const html = example('theme');
  for (const system of ['light', 'dark'] as const) {
    for (const saved of ['system', 'light', 'dark'] as const) {
      const { context, page } = await fixture(browser, html, system, saved);
      const expected = saved === 'system' ? system : saved;
      assert.deepEqual(await cardValues(page), palettes[expected]);
      assert.equal(await page.locator('#theme').inputValue(), saved);
      assert.equal(await page.locator('#theme').evaluate((e) => getComputedStyle(e).colorScheme), expected);
      console.log(`theme saved=${saved}, browser=${system}: ${JSON.stringify(await cardValues(page))}`);
      await page.emulateMedia({ colorScheme: system === 'light' ? 'dark' : 'light' });
      const afterChange = saved === 'system' ? (system === 'light' ? 'dark' : 'light') : saved;
      assert.deepEqual(await cardValues(page), palettes[afterChange]);
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No page overflow.');
      }
      await context.close();
    }
  }
  const { context, page } = await fixture(browser, html, 'dark');
  await page.keyboard.press('Tab');
  assert(await page.locator('#theme').evaluate((element) => document.activeElement === element));
  assert.equal(await page.getByLabel('Color theme').count(), 1);
  await page.selectOption('#theme', 'light');
  assert.equal(await page.locator('#theme').inputValue(), 'light');
  assert.deepEqual(await cardValues(page), palettes.light);
  assert.equal(await page.evaluate(() => localStorage.getItem('lesson-theme')), 'light');
  await page.reload();
  assert.deepEqual(await cardValues(page), palettes.light);
  await page.selectOption('#theme', 'system');
  await page.reload();
  assert.equal(await page.evaluate(() => localStorage.getItem('lesson-theme')), 'system');
  assert.deepEqual(await cardValues(page), palettes.dark);
  await context.close();

  const unknown = await fixture(browser, html, 'dark', 'unknown');
  assert.equal(await unknown.page.locator('#theme').inputValue(), 'system');
  assert.deepEqual(await cardValues(unknown.page), palettes.dark);
  await unknown.context.close();

  const blocked = await fixture(browser, html, 'dark', undefined, true);
  await blocked.page.selectOption('#theme', 'light');
  assert.deepEqual(await cardValues(blocked.page), palettes.light);
  await blocked.page.reload();
  assert.deepEqual(await cardValues(blocked.page), palettes.dark);
  await blocked.context.close();

  const noScript = await fixture(browser, html, 'dark', undefined, false, false);
  assert.deepEqual(await cardValues(noScript.page), palettes.dark);
  assert(await noScript.page.locator('#theme').isDisabled());
  await noScript.context.close();
  console.log('theme: live preference changes, widths, keyboard focus, reload, invalid/blocked storage, and no-script checks passed');
}

async function verifyExercises(browser: Browser) {
  const { exercises } = YAML.parse(readFileSync(join(lessonDir, 'exercises.yaml'), 'utf8'));
  for (const exercise of exercises.filter((e: { tests?: string }) => e.tests)) {
    for (const variant of ['solution', 'starter']) {
      const css = exercise[variant].match(/= """\n([\s\S]*?)"""/)[1];
      const base = exercise.id === 'remove-pinned-surface'
        ? ':root { --surface: #ffffff; --text: #172033; color-scheme: light; } :root[data-theme="dark"] { --surface: #172033; --text: #f3f4f6; color-scheme: dark; }'
        : '';
      const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Exercise</title><style>${base}\n${css}</style></head><body><div class="card">Card</div></body></html>`;
      const { context, page } = await fixture(browser, html);
      assert.deepEqual(await cardValues(page), palettes.light);
      await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
      if (variant === 'solution') {
        assert.deepEqual(await cardValues(page), palettes.dark);
      } else {
        assert.notDeepEqual(await cardValues(page), palettes.dark, 'Starter must expose the dark-mode defect.');
      }
      console.log(`exercise ${exercise.id}: ${variant} ${JSON.stringify(await cardValues(page))}`);
      await context.close();
    }
  }
  const reading = exercises.find((e: { id: string }) => e.id === 'trace-two-cards');
  const html = reading.prompt.match(/```html\n([\s\S]*?)\n```/)[1];
  const { context, page } = await fixture(browser, html);
  assert.equal(await color(page, '#a'), 'rgb(0, 128, 128)');
  assert.equal(await color(page, '#b'), 'rgb(0, 0, 128)');
  await page.addStyleTag({ content: ':root { --base: navy; --ink: var(--base); } #b { --base: teal; }' });
  assert.equal(await color(page, '#b'), 'rgb(0, 0, 128)');
  await page.addStyleTag({ content: '#b { --ink: var(--base); }' });
  assert.equal(await color(page, '#b'), 'rgb(0, 128, 128)');
  await context.close();
  console.log('exercises: scope prediction and inherited-alias explanation passed');
}

const scratch = mkdtempSync(join(lessonDir, '.browser-check-'));
const previousTemp = process.env.TMPDIR;
process.env.TMPDIR = scratch;
let browser: Browser | undefined;
try {
  browser = await chromium.launch({ headless: true });
  console.log(`Browser: Chromium ${browser.version()}`);
  const checks = { minimal: verifyMinimal, scoped: verifyScoped, fallbacks: verifyFallbacks, theme: verifyTheme, exercises: verifyExercises };
  for (const name of names) {
    if (requested === 'all' || requested === name) await checks[name as keyof typeof checks](browser);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (previousTemp === undefined) delete process.env.TMPDIR;
  else process.env.TMPDIR = previousTemp;
  rmSync(scratch, { recursive: true, force: true });
}
