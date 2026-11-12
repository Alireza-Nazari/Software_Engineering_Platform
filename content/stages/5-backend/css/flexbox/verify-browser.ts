/**
 * Run from the repository root with its installed Playwright and local Chrome:
 *   node content/stages/5-backend/css/flexbox/verify-browser.ts
 * Or select one example: links, center, cards, shrink, navigation, overflow.
 *
 * Reads the exact lesson fences and exercise HTML. Does not generate files or use
 * a server. Prints browser version and actual measurements for the RUN-OUTSIDE
 * placeholders. The lesson page still needs a separate visual review in the site.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, type Page } from '@playwright/test';
import YAML from 'yaml';

const mdx = readFileSync(new URL('./index.mdx', import.meta.url), 'utf8');
const html = new Map(
  [...mdx.matchAll(/```html title="([^"]+)"\n([\s\S]*?)\n```/g)]
    .map((match) => [match[1].replace(/\.html$/, ''), match[2]]),
);
const { exercises } = YAML.parse(
  readFileSync(new URL('./exercises.yaml', import.meta.url), 'utf8'),
);

function near(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 0.1, `${label}: ${actual} != ${expected}`);
}

async function boxes(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((nodes) => nodes.map((node) => {
    const rect = node.getBoundingClientRect();
    return {
      x: rect.x, y: rect.y, width: rect.width, height: rect.height,
      right: rect.right, bottom: rect.bottom,
    };
  }));
}

async function fits(page: Page, selector: string): Promise<void> {
  assert.equal(await page.locator(selector).evaluateAll(
    (nodes) => nodes.every((node) => node.scrollWidth <= node.clientWidth + 1),
  ), true, `${selector} has horizontal overflow`);
}

const checks: Record<string, (page: Page) => Promise<unknown>> = {
  async links(page) {
    const items = await boxes(page, 'a');
    near(items[1].y, items[0].y, 'same line');
    near(items[2].y, items[0].y, 'same line');
    near(items[1].x - items[0].right, 16, 'first gap');
    near(items[2].x - items[1].right, 16, 'second gap');
    return { gaps: [items[1].x - items[0].right, items[2].x - items[1].right] };
  },
  async center(page) {
    const [parent] = await boxes(page, 'main');
    const [paragraph, button] = await boxes(page, 'main > *');
    near(parent.height, 240, 'panel height');
    near(button.y - paragraph.bottom, 16, 'vertical gap');
    near(paragraph.y - parent.y, parent.bottom - button.bottom, 'equal vertical room');
    for (const item of [paragraph, button]) {
      near(item.x + item.width / 2, parent.x + parent.width / 2, 'horizontal center');
    }
    await page.locator('main').evaluate((node) => { node.style.flexDirection = 'row'; });
    const row = await boxes(page, 'main > *');
    near(row[1].x - row[0].right, 16, 'row gap after changing direction');
    for (const item of row) near(item.y + item.height / 2, 120, 'row cross-axis center');
    return { height: parent.height, gap: 16, columnAndRowCentered: true };
  },
  async cards(page) {
    const first = await boxes(page, 'article');
    [150, 150, 320].forEach((size, i) => near(first[i].width, size, `320px card ${i}`));
    near(first[0].y, first[1].y, 'A and B share a line');
    assert.ok(first[2].y > first[0].y, 'C starts another line');
    near(first[2].y - first[0].bottom, 20, 'line gap');
    await page.locator('.cards').evaluate((node) => { node.style.width = '280px'; });
    const second = await boxes(page, 'article');
    second.forEach((item, i) => near(item.width, 280, `280px card ${i}`));
    assert.ok(second[0].y < second[1].y && second[1].y < second[2].y);
    return { at320: first.map((x) => x.width), at280: second.map((x) => x.width) };
  },
  async shrink(page) {
    const first = await boxes(page, 'main > div');
    near(first[0].width, 160, 'large item');
    near(first[1].width, 80, 'small item');
    near(first[1].x - first[0].right, 20, 'gap');
    await page.locator('.large').evaluate((node) => { node.style.flexShrink = '0'; });
    const protectedItem = await boxes(page, 'main > div');
    near(protectedItem[0].width, 200, 'zero factor');
    near(protectedItem[1].width, 40, 'remaining item');
    // Check the growth example with the same two boxes and no active limits.
    await page.locator('main').evaluate((node) => { node.style.width = '500px'; });
    await page.locator('.large').evaluate((node) => { node.style.flex = '1 1 100px'; });
    await page.locator('.small').evaluate((node) => { node.style.flex = '1 1 200px'; });
    const growth = await boxes(page, 'main > div');
    near(growth[0].width, 190, 'first growth item');
    near(growth[1].width, 290, 'second growth item');
    return {
      shrink: first.map((x) => x.width),
      zeroFactor: protectedItem.map((x) => x.width),
      grow: growth.map((x) => x.width),
    };
  },
  async navigation(page) {
    const layouts = [];
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await fits(page, 'html');
      await fits(page, 'nav');
      const [parent] = await boxes(page, 'nav');
      const items = await boxes(page, 'nav a');
      near(items[3].right, parent.right, `account at end, width ${width}`);
      layouts.push({ viewport: width, lines: new Set(items.map((x) => x.y)).size });
    }
    await page.locator('body').click({ position: { x: 1, y: 1 } });
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    });
    const focusOrder: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      await page.keyboard.press('Tab');
      focusOrder.push(await page.evaluate(() => document.activeElement?.getAttribute('href') ?? ''));
    }
    const sourceOrder = await page.locator('nav a').evaluateAll(
      (items) => items.map((item) => item.getAttribute('href')),
    );
    assert.deepEqual(focusOrder, sourceOrder, 'keyboard order must match source order');
    await page.locator('html').evaluate((node) => { node.setAttribute('dir', 'rtl'); });
    const [rtlParent] = await boxes(page, 'nav');
    const [account] = await boxes(page, '.account');
    near(account.x, rtlParent.x, 'RTL inline end is left');
    await page.locator('nav a').first().evaluate((node) => {
      node.textContent = 'AnExtremelyLongProjectNavigationLabelWithoutSpaces'.repeat(4);
    });
    await fits(page, 'html');
    await fits(page, 'nav');
    return { layouts, focusOrder, rtlAndLongLabelFit: true };
  },
  async overflow(page) {
    const [before] = await boxes(page, '.title');
    assert.ok(before.width > 228, 'bug must reproduce before the fix');
    assert.equal(await page.locator('.row').evaluate(
      (node) => node.scrollWidth > node.clientWidth,
    ), true, 'the broken row must overflow');
    await page.locator('.title').evaluate((node) => { node.style.minWidth = '0'; });
    const [boxOnly] = await boxes(page, '.title');
    near(boxOnly.width, 228, 'box after removing automatic minimum');
    assert.equal(await page.locator('.title').evaluate(
      (node) => node.scrollWidth > node.clientWidth,
    ), true, 'unbroken text still overflows the narrower box');
    await page.locator('.title').evaluate((node) => { node.style.overflowWrap = 'anywhere'; });
    await fits(page, '.title');
    await fits(page, '.row');
    for (const title of ['report.csv', 'LongUnbrokenFilename'.repeat(15)]) {
      await page.locator('.title').evaluate((node, text) => { node.textContent = text; }, title);
      await fits(page, '.title');
      await fits(page, '.row');
      const [badge] = await boxes(page, '.badge');
      near(badge.width, 40, 'badge remains fixed');
    }
    return { afterMinWidth: boxOnly.width, fullFixAndChangedTextFit: true };
  },
};

const selected = process.argv.slice(2);
const names = selected.length ? selected : Object.keys(checks);
for (const name of names) assert.ok(checks[name] && html.has(name), `Unknown example: ${name}`);

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  console.log(`Browser: Chrome ${browser.version()}`);
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  for (const name of names) {
    await page.setViewportSize({ width: 800, height: 600 });
    await page.setContent(html.get(name)!);
    console.log(`${name}: ${JSON.stringify(await checks[name](page))}`);
  }
  if (!selected.length) {
    for (const id of ['diagnose-filename', 'design-project-nav']) {
      const exercise = exercises.find((item: { id: string }) => item.id === id);
      const solution = /```html\n([\s\S]*?)\n```/.exec(exercise.answer)?.[1];
      assert.ok(solution, `No complete HTML answer for ${id}`);
      await page.setContent(solution);
      if (id === 'diagnose-filename') {
        await fits(page, '.row');
        await fits(page, '.title');
        const [badge] = await boxes(page, '.badge');
        const [title] = await boxes(page, '.title');
        near(badge.width, 40, 'exercise badge');
        near(title.width, 228, 'exercise title');
        console.log(`${id}: fixed badge 40, title 228, no horizontal overflow`);
      } else {
        console.log(`${id}: ${JSON.stringify(await checks.navigation(page))}`);
      }
    }
  }
} finally {
  await browser.close();
}
