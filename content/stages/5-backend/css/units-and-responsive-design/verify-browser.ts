// Run from the repository root with its existing Playwright installation.
// Reads the published examples directly; writes no reports or generated pages.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright';
import YAML from 'yaml';

const read = (file: string): string => readFileSync(new URL(file, import.meta.url), 'utf8');
const lesson = read('index.mdx');
const quiz = YAML.parse(read('quiz.yaml'));
const exercises = YAML.parse(read('exercises.yaml'));
const requested = process.argv[2] ?? 'all';
const examples = new Map<string, string>();
for (const match of lesson.matchAll(/```html title="([^"]+)"\n([\s\S]*?)\n```/g)) {
  examples.set(match[1].replace(/\.html$/, ''), match[2]);
}

function htmlFence(markdown: string): string {
  const match = /```html\n([\s\S]*?)\n```/.exec(markdown);
  assert.ok(match, 'A complete HTML example must be present');
  return match[1];
}

async function setExample(page: Page, name: string, width: number): Promise<void> {
  const html = examples.get(name);
  assert.ok(html, `Unknown example: ${name}`);
  await page.setViewportSize({ width, height: 900 });
  await page.setContent(html);
}

async function measure(page: Page, selector: string) {
  return page.locator(selector).first().evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      font: parseFloat(style.fontSize),
      padding: parseFloat(style.paddingLeft),
      cssWidth: parseFloat(style.width),
      outerWidth: element.getBoundingClientRect().width,
      columns: style.gridTemplateColumns,
    };
  });
}

function near(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 0.1, `${actual} differs from ${expected}`);
}

async function noOverflow(page: Page): Promise<void> {
  const dimensions = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    available: document.documentElement.clientWidth,
  }));
  assert.ok(dimensions.content <= dimensions.available, JSON.stringify(dimensions));
}

async function gridCheck(page: Page, selector: string, width: number, root = 16) {
  await page.setViewportSize({ width, height: 900 });
  await page.evaluate((size) => { document.documentElement.style.fontSize = `${size}px`; }, root);
  const value = await measure(page, selector);
  const columns = value.columns.split(' ').length;
  // The fresh Chromium profile's initial font is 16px, independent of the authored root.
  const expectedColumns = width >= 768 ? 2 : 1;
  const main = Math.min(width - 2 * root, 60 * root);
  const column = (main - (expectedColumns - 1) * root) / expectedColumns;
  assert.equal(columns, expectedColumns);
  near(value.outerWidth, main);
  near(parseFloat(value.columns), column);
  await noOverflow(page);
  return { viewport: width, root, columns, main: value.outerWidth, tracks: value.columns };
}

const cases: Record<string, (page: Page) => Promise<void>> = {
  async notice(page) {
    for (const [viewport, expected] of [[360, 328], [800, 600]]) {
      await setExample(page, 'notice', viewport);
      const value = await measure(page, 'main');
      near(value.outerWidth, expected);
      await noOverflow(page);
      console.log(JSON.stringify({ viewport, mainWidth: value.outerWidth }));
    }
  },
  async 'unit-bases'(page) {
    await setExample(page, 'unit-bases', 800);
    const child = await measure(page, '.child');
    const root = await measure(page, '.root');
    const viewport = await measure(page, '.viewport');
    near(child.font, 30);
    near(child.padding, 15);
    near(child.cssWidth, 200);
    near(child.outerWidth, 230);
    near(root.cssWidth, 32);
    near(viewport.cssWidth, 80);
    console.log(JSON.stringify({ viewport: 800, child, remWidth: root.cssWidth, vwWidth: viewport.cssWidth }));
    await page.setViewportSize({ width: 1000, height: 900 });
    near((await measure(page, '.viewport')).cssWidth, 100);
    near((await measure(page, '.child')).cssWidth, 200);
    await page.evaluate(() => { document.documentElement.style.fontSize = '20px'; });
    near((await measure(page, '.root')).cssWidth, 40);
    near((await measure(page, '.child')).font, 30);
    console.log('Changing viewport or root changes only the expected reference-dependent values.');
  },
  async 'responsive-grid'(page) {
    await setExample(page, 'responsive-grid', 390);
    for (const width of [320, 390, 767, 768, 769, 1100, 1440]) {
      console.log(JSON.stringify(await gridCheck(page, 'main', width)));
    }
    console.log(JSON.stringify(await gridCheck(page, 'main', 800, 20)));
  },
  async 'support-page'(page) {
    await setExample(page, 'support-page', 390);
    for (const root of [16, 24, 32]) {
      for (const width of [320, 390, 767, 768, 769, 1440]) {
        console.log(JSON.stringify(await gridCheck(page, '.layout', width, root)));
      }
    }
    await page.setViewportSize({ width: 390, height: 900 });
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('.action').evaluate((el) => document.activeElement === el), true);
    console.log('The support link is reachable with Tab. Manually inspect the focus outline and page zoom.');
  },
  async 'overflow-bug'(page) {
    await setExample(page, 'overflow-bug', 390);
    const before = await measure(page, '.panel');
    near(before.outerWidth, 442);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), true);
    await page.addStyleTag({ content: '.panel { box-sizing: border-box; }' });
    const after = await measure(page, '.panel');
    near(after.outerWidth, 390);
    await noOverflow(page);
    console.log(JSON.stringify({ before, after, repairedContentWidth: after.outerWidth - 48 - 4 }));
    // Verify the second repair independently on the original example.
    await setExample(page, 'overflow-bug', 390);
    await page.addStyleTag({ content: '.panel { width: auto; }' });
    near((await measure(page, '.panel')).outerWidth, 390);
    await noOverflow(page);
    console.log('Removing the explicit width also fixes this normal-flow block.');
  },
  async quiz(page) {
    const question = quiz.questions.find((q: { id: string }) => q.id === 'local-font-then-padding');
    await page.setContent(question.code);
    const value = await measure(page, 'p');
    near(value.font, 30);
    near(value.padding, 15);
    const correct = question.options.find((option: { correct?: boolean }) => option.correct).text;
    assert.equal(`${value.font}px font, ${value.padding}px padding`, correct);
    console.log(JSON.stringify({ question: question.id, font: value.font, padding: value.padding }));
  },
  async exercises(page) {
    const trace = exercises.exercises.find((ex: { id: string }) => ex.id === 'trace-nested-fonts');
    await page.setContent(htmlFence(trace.prompt));
    const sizes = await page.locator('li').evaluateAll((items) => items.map((item) => getComputedStyle(item).fontSize));
    assert.deepEqual(sizes, ['24px', '36px', '24px']);
    console.log(JSON.stringify({ exercise: trace.id, sizes }));
    const design = exercises.exercises.find((ex: { id: string }) => ex.id === 'design-help-page');
    await page.setContent(htmlFence(design.answer));
    for (const root of [16, 24, 32]) {
      for (const width of [390, 767, 768, 769, 1440]) {
        console.log(JSON.stringify(await gridCheck(page, '.layout', width, root)));
      }
    }
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('a').first().evaluate((el) => document.activeElement === el), true);
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('a').nth(1).evaluate((el) => document.activeElement === el), true);
    console.log('The design model preserves link focus order.');
  },
  async lesson(page) {
    const url = process.argv[3];
    assert.ok(url, 'Pass the lesson URL from an already-running local academy server.');
    const parsed = new URL(url);
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname), 'Use a local server');
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(url, { waitUntil: 'networkidle' });
      for (const theme of ['light', 'dark']) {
        await page.evaluate((value) => { document.documentElement.dataset.theme = value; }, theme);
        await noOverflow(page);
        assert.ok(await page.getByRole('heading', { name: 'Why this matters', exact: true }).count());
        assert.ok(await page.getByRole('heading', { name: 'Checkpoint', exact: true }).count());
        console.log(JSON.stringify({ lesson: url, width, theme, pageOverflow: false }));
      }
    }
    console.log('Also inspect diagram readability, advance every step, and run the Python cell in the visible lesson.');
  },
};

const selected = requested === 'all' ? Object.keys(cases).filter((name) => name !== 'lesson') : [requested];
for (const name of selected) assert.ok(cases[name], `Choose all, ${Object.keys(cases).join(', ')}`);
const browser = await chromium.launch({ headless: true });
try {
  console.log(`Chromium ${browser.version()}`);
  for (const name of selected) {
    const context = await browser.newContext({ viewport: { width: 800, height: 900 } });
    try {
      const page = await context.newPage();
      await page.route('**/*', (route) => {
        const hostname = new URL(route.request().url()).hostname;
        return ['localhost', '127.0.0.1', '[::1]'].includes(hostname) ? route.continue() : route.abort();
      });
      console.log(`--- ${name} ---`);
      await cases[name](page);
    } finally {
      await context.close();
    }
  }
  console.log('All selected browser checks passed.');
} finally {
  await browser.close();
}
