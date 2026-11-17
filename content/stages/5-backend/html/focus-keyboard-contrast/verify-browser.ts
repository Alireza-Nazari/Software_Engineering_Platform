// Run from the repository root with Node.js 22.18+ (native TypeScript type stripping) and the installed Playwright dependency.
// Usage: node content/stages/5-backend/html/focus-keyboard-contrast/verify-browser.ts [save.html|skip.html|profile.html|broken-save.html|jumpy.html|inspect-focus|events]
// All temporary browser files stay inside this lesson and are removed after the run.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';

const folder = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(folder, 'index.mdx'), 'utf8');
const examples = new Map(
  [...source.matchAll(/```html title="([^"]+)"\n([\s\S]*?)\n```/g)]
    .map((match): [string, string] => [match[1], match[2]]),
);
const selected = process.argv[2];
const names = ['save.html', 'skip.html', 'profile.html', 'broken-save.html', 'jumpy.html', 'inspect-focus', 'events'];
if (selected && !names.includes(selected)) throw new Error(`Choose one of: ${names.join(', ')}`);

async function focus(page: Page): Promise<string> {
  return page.evaluate(() => document.activeElement?.id ?? '');
}

async function assertFocus(page: Page, expected: string): Promise<void> {
  await page.waitForFunction(id => document.activeElement?.id === id, expected);
  assert.equal(await focus(page), expected);
}

async function assertRing(page: Page): Promise<void> {
  const outline = await page.evaluate(() => {
    const target = document.activeElement;
    if (!target) return null;
    const style = getComputedStyle(target);
    const rect = target.getBoundingClientRect();
    return {
      style: style.outlineStyle,
      width: style.outlineWidth,
      visible: rect.top >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth,
    };
  });
  assert.ok(outline);
  assert.equal(outline.style, 'solid');
  assert.equal(outline.width, '3px');
  assert.equal(outline.visible, true);
}

// Load pages from real files: fragment links (the skip link) do not move focus on data: URLs.
async function openPage(page: Page, html: string): Promise<void> {
  const file = join(scratch, `page-${Math.random().toString(36).slice(2)}.html`);
  writeFileSync(file, html);
  await page.goto(pathToFileURL(file).href);
}

async function runExample(page: Page, name: string): Promise<void> {
  const html = examples.get(name === 'inspect-focus' || name === 'events' ? 'save.html' : name);
  assert.ok(html, `Missing complete HTML block for ${name}`);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await openPage(page, html);
  await page.keyboard.press('Tab');

  if (name === 'events') {
    await assertFocus(page, 'save');
    await page.evaluate(() => {
      const log: string[] = [];
      (window as unknown as { log: string[] }).log = log;
      for (const type of ['keydown', 'keyup', 'click']) {
        document.querySelector('#save')?.addEventListener(type, event => {
          log.push(event instanceof KeyboardEvent ? `${type} ${event.key === ' ' ? 'Space' : event.key}` : type);
        });
      }
    });
    const read = () => page.evaluate(() => (window as unknown as { log: string[] }).log.splice(0));
    await page.keyboard.press('Enter');
    const enter = await read();
    await page.keyboard.press('Space');
    const space = await read();
    assert.deepEqual(enter, ['keydown Enter', 'click', 'keyup Enter']);
    assert.deepEqual(space, ['keydown Space', 'keyup Space', 'click']);
    console.log(`Enter on a button: ${enter.join(' -> ')}`);
    console.log(`Space on a button: ${space.join(' -> ')}`);
    const nativeTree = await page.locator('#save').ariaSnapshot();
    await openPage(page, examples.get('broken-save.html') ?? '');
    const divTree = await page.locator('#save').ariaSnapshot();
    assert.equal(divTree, nativeTree);
    console.log(`Accessibility snapshot, native button: ${nativeTree}`);
    console.log(`Accessibility snapshot, div role="button": ${divTree}`);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    assert.notEqual(await focus(page), 'save');
    console.log('Tab x2 on the div page never focuses #save');
  } else if (name === 'broken-save.html') {
    await assertFocus(page, 'cancel');
    const outline = await page.locator('#cancel').evaluate(e => getComputedStyle(e).outlineStyle);
    assert.equal(outline, 'none');
    await page.keyboard.press('Tab');
    assert.notEqual(await focus(page), 'save');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    assert.notEqual(await focus(page), 'save');
    await page.locator('#save').click();
    assert.equal(await page.locator('#message').textContent(), 'Saved locally.');
    console.log('Tab: cancel (outline: none); Tab: leaves the page; #save never focused; mouse click: Saved locally.');
  } else if (name === 'jumpy.html') {
    const order: string[] = [await focus(page)];
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Tab');
      order.push(await focus(page));
    }
    assert.deepEqual(order, ['phone', 'name', 'email', 'send']);
    console.log(`Tab order: ${order.join(' -> ')} (visual order: name, email, phone, send)`);
  } else if (name === 'save.html' || name === 'inspect-focus') {
    await assertFocus(page, 'save');
    await assertRing(page);
    if (name === 'inspect-focus') {
      await page.addStyleTag({ content: ':focus-visible { outline: none; }' });
      assert.equal(await page.locator('#save').evaluate(e => getComputedStyle(e).outlineStyle), 'none');
      console.log(`document.activeElement.id = ${JSON.stringify(await focus(page))}`);
    }
    await page.keyboard.press('Space');
    assert.equal(await page.locator('#message').textContent(), 'Saved locally.');
    await assertFocus(page, 'save');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#message').textContent(), 'Saved locally.');
    await assertFocus(page, 'save');
    console.log('Tab: save; Space and Enter: Saved locally.; focus: save');
  } else if (name === 'skip.html') {
    await assertFocus(page, 'skip');
    await assertRing(page);
    await page.keyboard.press('Enter');
    await assertFocus(page, 'main-title');
    await assertRing(page);
    await page.keyboard.press('Tab');
    await assertFocus(page, 'edit');
    await assertRing(page);
    await page.keyboard.press('Shift+Tab');
    assert.equal(await page.locator('nav a').evaluate(e => e === document.activeElement), true);
    console.log('Tab: skip; Enter: main-title; Tab: edit; Shift+Tab: Help');
  } else {
    await assertFocus(page, 'edit');
    await assertRing(page);
    await page.keyboard.press('Enter');
    await assertFocus(page, 'name');
    await assertRing(page);
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
    await page.keyboard.type('Grace');
    await page.keyboard.press('Tab');
    await assertFocus(page, 'cancel');
    await assertRing(page);
    await page.keyboard.press('Tab');
    await assertFocus(page, 'save');
    await assertRing(page);
    await page.keyboard.press('Enter');
    await assertFocus(page, 'edit');
    assert.equal(await page.locator('#status').textContent(), 'Display name: Grace');
    console.log('Open: name; Tab: cancel; Tab: save; Save: Grace; focus: edit');

    await page.keyboard.press('Enter');
    await assertFocus(page, 'name');
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
    await page.keyboard.type('Lin');
    await page.keyboard.press('Escape');
    await assertFocus(page, 'edit');
    assert.equal(await page.locator('#status').textContent(), 'Display name: Grace');
    console.log('Escape after reopening: Grace; focus: edit');

    await page.keyboard.press('Enter');
    await assertFocus(page, 'name');
    assert.equal(await page.locator('#name').inputValue(), 'Grace');
    await page.keyboard.press('Tab');
    await assertFocus(page, 'cancel');
    await page.keyboard.press('Enter');
    await assertFocus(page, 'edit');
    assert.equal(await page.locator('#status').textContent(), 'Display name: Grace');

    await page.keyboard.press('Enter');
    for (const key of ['Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
      await page.keyboard.press(key);
      // Browser chrome may be reached; background page controls must not be.
      assert.notEqual(await focus(page), 'edit');
    }
    await page.keyboard.press('Escape');
    await assertFocus(page, 'edit');
    console.log('Cancel, reopening draft reset, and modal background exclusion: PASS');
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errors, []);
}

const scratch = mkdtempSync(join(folder, '.browser-check-'));
const originalTmp = process.env.TMPDIR;
process.env.TMPDIR = scratch;
let browser: Browser | undefined;
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  console.log(`Google Chrome ${browser.version()}`);
  for (const width of [1440, 390]) {
    for (const colorScheme of ['light', 'dark'] as const) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme });
      for (const name of selected ? [selected] : names) {
        const page = await context.newPage();
        page.setDefaultTimeout(5000);
        console.log(`${name}, ${width}px, ${colorScheme}`);
        await runExample(page, name);
        await page.close();
      }
      await context.close();
    }
  }
  console.log('Browser checks: PASS');
} finally {
  await browser?.close();
  if (originalTmp === undefined) delete process.env.TMPDIR;
  else process.env.TMPDIR = originalTmp;
  rmSync(scratch, { recursive: true, force: true });
}
