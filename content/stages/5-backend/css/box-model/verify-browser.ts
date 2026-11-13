/**
 * Browser checks for the HTML printed in this lesson, with no duplicated fixtures.
 * Run from the repository root with its installed Node and @playwright/test:
 *   node content/stages/5-backend/css/box-model/verify-browser.ts all
 * Use --list to validate fixture discovery without launching a browser.
 * Temporary browser files stay inside this lesson folder and are removed afterward.
 */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Page } from '@playwright/test';
import YAML from 'yaml';

const lessonDir = dirname(fileURLToPath(import.meta.url));
const mdx = readFileSync(join(lessonDir, 'index.mdx'), 'utf8');
const htmlBlocks = new Map(
  [...mdx.matchAll(/^```html title="([^"]+)"\n([\s\S]*?)^```/gm)]
    .map((match) => [match[1].replace(/\.html$/, ''), match[2]]),
);
const cases = ['first-box', 'compare-boxes', 'collapsed-gap', 'order-card', 'measure-widths'] as const;
for (const name of cases) assert.ok(htmlBlocks.has(name), `Missing HTML block: ${name}`);
const selected = process.argv[2] ?? 'all';

if (selected === '--list') {
  console.log(cases.join('\n'));
} else {
  assert.ok(selected === 'all' || cases.some((name) => name === selected), 'Unknown case');
  const scratch = mkdtempSync(join(lessonDir, '.browser-'));
  const previousTmp = process.env.TMPDIR;
  process.env.TMPDIR = scratch;
  try {
    const browser = await chromium.launch({ headless: true });
    try {
      console.log(`Chromium ${browser.version()}`);
      const pageErrors: string[] = [];
      // A fresh context per case keeps each example's top-level `const` declarations
      // in their own JavaScript realm, so one example cannot break the next.
      const freshPage = async (): Promise<Page> => {
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const created = await context.newPage();
        created.on('pageerror', (error) => pageErrors.push(error.message));
        return created;
      };
      let page = await freshPage();
      for (const name of cases.filter((name) => selected === 'all' || name === selected)) {
        await page.context().close();
        page = await freshPage();
        await page.setContent(htmlBlocks.get(name)!, { waitUntil: 'load' });
        if (name === 'first-box') {
          const width = await borderWidth(page, '.card');
          assert.equal(width, 248);
          console.log(`[${name}]\nborder width: ${width}px`);
        } else {
          const report = await page.locator('#report').innerText();
          if (name === 'measure-widths') {
            // Rows a and b are platform independent. Row c is classic-scrollbar output
            // and platform dependent (overlay scrollbars take no space), so only its border box is checked.
            const rows = report.split('\n');
            assert.equal(rows[0], 'a: computed 200px, client 240, offset 248, rect 248');
            assert.equal(rows[1], 'b: computed 200px, client 192, offset 200, rect 200');
            assert.match(rows[2], /offset 248, rect 248$/);
            console.log(`[${name}]\n${report}`);
            continue;
          }
          const expected: Record<string, string> = {
            'compare-boxes': 'content-box border: 248px\nborder-box border: 200px',
            'collapsed-gap': 'gap: 24px',
            'measure-widths': '',
            'order-card': 'panel: 320px\nbuggy: 356px\nfixed: 320px\ninset: 296px',
          };
          assert.equal(report, expected[name]);
          console.log(`[${name}]\n${report}`);
        }

        if (name === 'compare-boxes') {
          const contentWidth = await page.locator('#border').evaluate((el) => {
            const css = getComputedStyle(el);
            return el.getBoundingClientRect().width
              - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)
              - parseFloat(css.borderLeftWidth) - parseFloat(css.borderRightWidth);
          });
          assert.equal(contentWidth, 152);
        }
        if (name === 'collapsed-gap') {
          for (const [margin, expectedGap] of [[20, 24], [36, 36], [-8, 16]]) {
            await page.locator('#second').evaluate((el, value) => {
              (el as HTMLElement).style.marginTop = `${value}px`;
            }, margin);
            const gap = await page.evaluate(() => {
              const first = document.querySelector('#first')!.getBoundingClientRect();
              const second = document.querySelector('#second')!.getBoundingClientRect();
              return second.top - first.bottom;
            });
            assert.equal(gap, expectedGap);
          }
        }
        if (name === 'order-card') {
          for (const viewportWidth of [390, 320]) {
            await page.setViewportSize({ width: viewportWidth, height: 900 });
            const panelWidth = Math.min(320, viewportWidth - 32);
            assert.equal(await borderWidth(page, '.panel'), panelWidth);
            assert.equal(await borderWidth(page, '#buggy'), panelWidth + 36);
            assert.equal(await borderWidth(page, '#fixed'), panelWidth);
            assert.equal(await borderWidth(page, '#inset'), panelWidth - 24);
          }
          for (const selector of ['#fixed', '#inset']) {
            const before = await page.locator(selector).evaluate((el) => el.getBoundingClientRect().height);
            await page.locator(selector).evaluate((el) => {
              el.textContent = 'Order ready for collection at the service desk. '.repeat(12);
              (el as HTMLElement).style.fontSize = '32px';
            });
            const after = await page.locator(selector).evaluate((el) => ({
              height: el.getBoundingClientRect().height,
              fits: el.scrollWidth <= el.clientWidth,
            }));
            assert.ok(after.height > before, `${selector} must grow with its text`);
            assert.ok(after.fits, `${selector} text must fit horizontally`);
          }
        }
      }

      if (selected === 'all') {
        // Parent-child margin collapse figure: margin escapes unless padding or flow-root intervenes.
        const parentTop = async (parentStyle: string): Promise<number> => {
          await page.context().close();
          page = await freshPage();
          await page.setContent('<!doctype html><style>body{margin:0}.p{' + parentStyle + '}.c{margin-top:24px;height:20px}</style><div class="p"><div class="c">child</div></div>');
          return page.locator('.p').evaluate((el) => el.getBoundingClientRect().top);
        };
        assert.equal(await parentTop(''), 24);
        assert.equal(await parentTop('padding-top:1px'), 0);
        assert.equal(await parentTop('display:flow-root'), 0);
        console.log('Parent-child collapse: checks passed');
        const data = YAML.parse(readFileSync(join(lessonDir, 'exercises.yaml'), 'utf8'));
        const reading = data.exercises.find((exercise: { id: string }) => exercise.id === 'predict-box-dimensions');
        const design = data.exercises.find((exercise: { id: string }) => exercise.id === 'design-order-panel');
        const htmlFrom = (text: string): string => {
          const match = /```html\n([\s\S]*?)```/.exec(text);
          assert.ok(match, 'Exercise needs a complete HTML example');
          return match[1];
        };
        await page.context().close();
        page = await freshPage();
        await page.setContent(htmlFrom(reading.prompt));
        assert.equal(await borderWidth(page, '.card'), 276);
        await page.locator('.card').evaluate((el) => { (el as HTMLElement).style.boxSizing = 'border-box'; });
        assert.equal(await borderWidth(page, '.card'), 240);
        const field = data.exercises.find((exercise: { id: string }) => exercise.id === 'fix-overflowing-field');
        await page.setContent(htmlFrom(field.prompt));
        assert.equal(await borderWidth(page, '.panel'), 300);
        assert.equal(await borderWidth(page, '.field'), 328);
        await page.locator('.field').evaluate((el) => { (el as HTMLElement).style.boxSizing = 'border-box'; });
        assert.equal(await borderWidth(page, '.field'), 300);
        await page.context().close();
        page = await freshPage();
        await page.setContent(htmlFrom(design.answer));
        for (const width of [1440, 390, 320]) {
          await page.setViewportSize({ width, height: 900 });
          assert.equal(await borderWidth(page, '.card'), await borderWidth(page, '.panel'));
        }
        console.log('Exercise HTML: sizing checks passed');
      }
      assert.deepEqual(pageErrors, [], 'Examples must not raise browser script errors');
      console.log('Browser assertions passed.');
    } finally {
      await browser.close();
    }
  } finally {
    if (previousTmp === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = previousTmp;
    rmSync(scratch, { recursive: true, force: true });
  }
}

async function borderWidth(page: Page, selector: string): Promise<number> {
  return page.locator(selector).evaluate((element) => element.getBoundingClientRect().width);
}
