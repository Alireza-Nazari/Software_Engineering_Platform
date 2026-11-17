/** Run from the repository root with Node 22.23.4+ (the repository's engines value; Node runs .ts
 * files directly only when type stripping is on by default, from 22.18) and existing dependencies.
 * Flags: --report prints structural reports, --browser runs Chromium checks, --aria also prints
 * ariaSnapshot() output. No files are generated. --browser requires a working Playwright Chromium install.
 * These checks verify this lesson's examples, not arbitrary HTML conformance.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse, type DefaultTreeAdapterTypes } from 'parse5';

type HtmlNode = DefaultTreeAdapterTypes.Node;
type HtmlElement = DefaultTreeAdapterTypes.Element;
type Report = { mains: number; headings: string[]; articles: number };

const lesson = readFileSync(new URL('./index.mdx', import.meta.url), 'utf8');
const examples = [...lesson.matchAll(/```html title="([^"]+)"\n([\s\S]*?)\n```/g)]
  .map((match) => ({ name: match[1], source: match[2] }));
assert.equal(examples.length, 5, 'Expected all five complete HTML examples');
const expected: Record<string, Report> = {
  'minimal.html': { mains: 1, headings: ['h1 Service notice'], articles: 0 },
  'updates.html': { mains: 1, headings: ['h1 Upload service updates', 'h2 Current updates', 'h3 Scheduled work'], articles: 1 },
  'notice.html': { mains: 1, headings: ['h1 Scheduled upload work', 'h2 Impact'], articles: 1 },
  'broken.html': { mains: 2, headings: [], articles: 0 },
  'compare.html': { mains: 1, headings: ['h1 Upload status', 'h2 Status terms', 'h2 About status words'], articles: 0 },
};
function flatten(node: HtmlNode): HtmlNode[] {
  return [node, ...('childNodes' in node ? node.childNodes.flatMap(flatten) : [])];
}
function textOf(node: HtmlNode): string {
  if ('value' in node) return node.value;
  return 'childNodes' in node ? node.childNodes.map(textOf).join('') : '';
}
function attr(node: HtmlElement, key: string): string | undefined {
  return node.attrs.find((entry) => entry.name === key)?.value;
}
for (const example of examples) {
  const errors: string[] = [];
  const tree = parse(example.source, { onParseError: (error) => errors.push(error.code) });
  assert.deepEqual(errors, [], `${example.name}: unexpected parser recovery`);
  const nodes = flatten(tree);
  const elements = nodes.filter((node): node is HtmlElement => 'tagName' in node);
  const pick = (tag: string) => elements.filter((node) => node.tagName === tag);
  const ids = elements.map((node) => attr(node, 'id')).filter((id) => id !== undefined);
  assert.equal(new Set(ids).size, ids.length, `${example.name}: duplicate IDs`);
  for (const link of pick('a')) {
    const href = attr(link, 'href');
    if (href?.startsWith('#')) assert.ok(ids.includes(href.slice(1)), 'Broken internal destination');
  }
  assert.equal(attr(pick('html')[0], 'lang'), 'en');
  assert.equal(pick('title').length, 1);
  const headings = elements.filter((node) => /^h[1-6]$/.test(node.tagName))
    .map((node) => `${node.tagName} ${textOf(node).trim()}`);
  const result = { mains: pick('main').length, headings, articles: pick('article').length };
  assert.deepEqual(result, expected[example.name], example.name);
  const lines = [
    `main elements: ${result.mains}`,
    `headings: ${headings.join(' | ') || '(none)'}`,
    `articles: ${result.articles}`,
  ];
  if (example.name === 'compare.html') {
    const sections = pick('section');
    const headed = (node: HtmlElement) => flatten(node).some((child) => 'tagName' in child && /^h[1-6]$/.test(child.tagName));
    const fakeLinks = pick('div').filter((node) => attr(node, 'onclick') !== undefined && attr(node, 'tabindex') === undefined);
    lines.push(
      `nav: ${pick('nav').length}, aside: ${pick('aside').length}, dl: ${pick('dl').length}, figure: ${pick('figure').length}`,
      `sections without a heading: ${sections.filter((node) => !headed(node)).length}`,
      `clickable divs with no tabindex: ${fakeLinks.length}`,
    );
  }
  const report = lines.join('\n');
  assert.ok(lesson.includes('```text title="' + example.name + ' structural report"\n' + report + '\n```'),
    `${example.name}: report differs from lesson`);
  if (process.argv.includes('--report')) console.log(`${example.name}\n${report}`);
  else console.log(`PASS ${example.name}${example.name === 'broken.html' ? ' (intentional defects detected)' : ''}`);
}

// Stepper pages: each highlighted html fence must be followed by its structural report.
const stepPages = [...lesson.matchAll(/```html \{[\d,-]+\}\n([\s\S]*?)\n```\n\n```text title="(Step \d report)"\n([\s\S]*?)\n```/g)];
assert.equal(stepPages.length, 3, 'Expected three Stepper pages');
for (const [, source, name, text] of stepPages) {
  const errors: string[] = [];
  const nodes = flatten(parse(source, { onParseError: (error) => errors.push(error.code) }));
  assert.deepEqual(errors, [], `${name}: unexpected parser recovery`);
  const elements = nodes.filter((node): node is HtmlElement => 'tagName' in node);
  const headings = elements.filter((node) => /^h[1-6]$/.test(node.tagName)).map((node) => `${node.tagName} ${textOf(node).trim()}`);
  const report = `main elements: ${elements.filter((node) => node.tagName === 'main').length}\nheadings: ${headings.join(' | ') || '(none)'}`;
  assert.equal(text, report, `${name}: report differs from page`);
  if (process.argv.includes('--report')) console.log(`${name}\n${report}`);
  else console.log(`PASS ${name}`);
}

if (process.argv.includes('--browser')) {
  const { chromium, expect } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true });
  try {
    console.log(`Browser version: Chromium ${browser.version()}`);
    if (process.argv.includes('--aria')) {
      for (const example of examples) {
        const page = await browser.newPage();
        try {
          await page.setContent(example.source);
          console.log(`--- ${example.name}\n${await page.locator('html').ariaSnapshot()}`);
          if (example.name === 'compare.html') {
            const stops: string[] = [];
            for (let index = 0; index < 6; index += 1) {
              await page.keyboard.press('Tab');
              stops.push(await page.evaluate(() => `${document.activeElement?.tagName.toLowerCase()} ${document.activeElement?.textContent?.trim()}`));
            }
            console.log(`Tab stops:\n${stops.join('\n')}`);
          }
        } finally {
          await page.close();
        }
      }
    }
    const diagramPage = await browser.newPage();
    try {
      await diagramPage.setContent('<!doctype html><html lang="en"><head><title>Diagram verification</title></head><body><main></main></body></html>');
      await diagramPage.addScriptTag({ path: fileURLToPath(import.meta.resolve('mermaid/dist/mermaid.min.js')) });
      const diagrams = [...lesson.matchAll(/```mermaid[^\n]*\n([\s\S]*?)\n```/g)].map((match) => match[1]);
      assert.equal(diagrams.length, 4);
      await diagramPage.evaluate(async (sources) => {
        const engine = (window as typeof window & { mermaid: typeof import('mermaid').default }).mermaid;
        engine.initialize({ startOnLoad: false, securityLevel: 'strict' });
        for (const [index, source] of sources.entries()) {
          await engine.parse(source);
          const { svg } = await engine.render(`lesson-diagram-${index}`, source);
          if (!svg.includes('<svg')) throw new Error(`Diagram ${index + 1} did not render`);
        }
      }, diagrams);
      console.log('PASS 4 Mermaid diagrams parsed and rendered');
    } finally {
      await diagramPage.close();
    }
    for (const width of [390, 1440]) {
      for (const colorScheme of ['light', 'dark'] as const) {
        const context = await browser.newContext({ viewport: { width, height: 1000 }, colorScheme });
        try {
          for (const example of examples) {
            const page = await context.newPage();
            try {
              await page.setContent(example.source);
              await expect(page.getByRole('main')).toHaveCount(expected[example.name].mains);
              await expect(page.getByRole('heading')).toHaveCount(expected[example.name].headings.length);
              for (const heading of expected[example.name].headings) {
                await expect(page.getByRole('heading', { name: heading.slice(3), level: Number(heading[1]), exact: true })).toHaveCount(1);
              }
              if (example.name === 'updates.html') {
                await expect(page.getByRole('banner')).toHaveCount(1);
                await expect(page.getByRole('navigation')).toHaveCount(1);
                await expect(page.getByRole('contentinfo')).toHaveCount(1);
                await expect(page.getByRole('region')).toHaveCount(0);
                const link = page.getByRole('link', { name: 'Current updates' });
                await page.keyboard.press('Tab');
                await expect(link).toBeFocused();
                await page.keyboard.press('Enter');
                assert.equal(await page.evaluate(() => location.hash), '#updates');
              }
              if (example.name === 'compare.html') {
                const stops: string[] = [];
                for (let index = 0; index < 6; index += 1) {
                  await page.keyboard.press('Tab');
                  stops.push(await page.evaluate(() => `${document.activeElement?.tagName.toLowerCase()} ${document.activeElement?.textContent?.trim()}`));
                }
                assert.deepEqual(stops, ['a Status terms', 'a Right: status terms', 'button Retry upload',
                  'button Cancel upload', 'button Retry download', 'button Cancel download']);
                await expect(page.getByRole('complementary')).toHaveCount(1);
                await expect(page.getByRole('navigation')).toHaveCount(1);
                await expect(page.getByRole('region')).toHaveCount(0);
              }
              if (example.name === 'notice.html') {
                await expect(page.getByRole('banner')).toHaveCount(0);
                await expect(page.getByRole('contentinfo')).toHaveCount(0);
                await expect(page.getByRole('region')).toHaveCount(0);
                const summary = page.locator('summary');
                const state = () => page.locator('details').evaluate((element) => (element as HTMLDetailsElement).open);
                assert.equal(await state(), false);
                await page.keyboard.press('Tab');
                await expect(summary).toBeFocused();
                await page.keyboard.press('Enter');
                assert.equal(await state(), true);
                await page.keyboard.press('Space');
                assert.equal(await state(), false);
              }
              assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false,
                `${example.name}: horizontal page overflow at ${width}px`);
            } finally {
              await page.close();
            }
          }
          console.log(`PASS browser examples: ${width}px, ${colorScheme}`);
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
}
