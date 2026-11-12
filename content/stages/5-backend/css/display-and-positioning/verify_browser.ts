/**
 * From the repository root, using its existing Playwright and YAML dependencies:
 *   node content/stages/5-backend/css/display-and-positioning/verify_browser.ts
 *   node content/stages/5-backend/css/display-and-positioning/verify_browser.ts flow.html
 *   node content/stages/5-backend/css/display-and-positioning/verify_browser.ts exercises
 *   node content/stages/5-backend/css/display-and-positioning/verify_browser.ts --static
 *
 * Reads the lesson itself so the tested HTML cannot drift from the printed examples.
 * Does not write files. --static runs the Python exercise tests without a browser.
 * Browser assertions are expected behavior, not a claim that they have already run.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import type { Page } from 'playwright';
import { parse } from 'yaml';

type Example = { name: string; html: string };
type Exercise = {
  id: string;
  kind: string;
  starter?: string;
  solution?: string;
  tests?: string;
};
type ExerciseResult = { id: string; solution: string; starter: string };
type Rect = { x: number; y: number; width: number; height: number; right: number; bottom: number };

const lesson = readFileSync(new URL('./index.mdx', import.meta.url), 'utf8');
const examples: Example[] = [...lesson.matchAll(/```html title="([^"]+)"\n([\s\S]*?)\n```/g)]
  .map((match) => ({ name: match[1], html: match[2] }));
const expectedNames = ['intro.html', 'display.html', 'flow.html', 'scroll.html', 'stack.html', 'card.html'];
assert.deepEqual(examples.map((example) => example.name), expectedNames);
for (const example of examples) {
  assert.match(example.html, /^<!doctype html>/i);
  assert.match(example.html, /<html lang="en">/);
  assert.match(example.html, /<meta name="viewport"/);
  assert.match(example.html, /<title>[^<]+<\/title>/);
  assert.match(example.html, /<\/html>$/);
}

const exerciseData = parse(readFileSync(new URL('./exercises.yaml', import.meta.url), 'utf8'));
const exercises: Exercise[] = exerciseData.exercises.filter(
  (exercise: Exercise) => exercise.kind === 'coding' || exercise.kind === 'debugging',
);
const pythonHarness = String.raw`
import json
import platform
import sys

exercise = json.load(sys.stdin)
results = {}
for variant in ("solution", "starter"):
    namespace = {}
    exec(compile(exercise[variant], exercise["id"] + ":" + variant, "exec"), namespace)
    exec(compile(exercise["tests"], exercise["id"] + ":tests", "exec"), namespace)
    tests = [(name, fn) for name, fn in namespace.items()
             if name.startswith("test_") and callable(fn)]
    if not tests:
        raise AssertionError("No tests found")
    failures = []
    for name, fn in tests:
        try:
            fn()
        except Exception as exc:
            failures.append(name + ": " + type(exc).__name__ + ": " + str(exc))
    results[variant] = {"css": namespace["CSS"], "count": len(tests), "failures": failures}
print(json.dumps({"python": platform.python_version(), "results": results}))
`;

function exerciseChecks(): ExerciseResult[] {
  return exercises.map((exercise) => {
    const result = spawnSync('python3', ['-I', '-c', pythonHarness], {
      input: JSON.stringify(exercise), encoding: 'utf8', timeout: 10_000,
    });
    assert.equal(result.status, 0, result.stderr || result.error?.message || 'Python exercise runner failed');
    const report = JSON.parse(result.stdout);
    const { solution, starter } = report.results;
    assert.deepEqual(solution.failures, [], `${exercise.id}: solution must pass`);
    assert.ok(starter.failures.length > 0, `${exercise.id}: starter must fail`);
    console.log(`CPython ${report.python}: ${exercise.id}: solution ${solution.count}/${solution.count}; starter fails ${starter.failures.length}/${starter.count}`);
    return { id: exercise.id, solution: solution.css, starter: starter.css };
  });
}

async function rect(page: Page, selector: string): Promise<Rect> {
  return page.locator(selector).evaluate((element) => {
    const { x, y, width, height, right, bottom } = element.getBoundingClientRect();
    return { x, y, width, height, right, bottom };
  });
}

function near(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) < 0.6, `${label}: got ${actual}, expected ${expected}`);
}

async function checkExample(page: Page, name: string): Promise<string> {
  if (name === 'intro.html') {
    const first = await rect(page, 'span:first-child');
    const second = await rect(page, 'span:last-child');
    near(first.y, second.y, 'inline spans share a line');
    await page.addStyleTag({ content: 'span { display: block; }' });
    const blockFirst = await rect(page, 'span:first-child');
    const blockSecond = await rect(page, 'span:last-child');
    near(blockSecond.y, blockFirst.bottom, 'blocks occupy successive rows');
    return 'inline: same line; block: successive rows';
  }
  if (name === 'display.html') {
    const word = await rect(page, '#word');
    const label = await rect(page, '#label');
    const row = await rect(page, '#row');
    assert.ok(word.width < 120, 'ordinary inline span ignores declared width');
    near(label.width, 120, 'inline-block width');
    near(label.height, 40, 'inline-block height');
    near(row.width, 120, 'block width');
    near(row.height, 40, 'block height');
    assert.ok(row.y >= label.bottom, 'block begins after the inline line');
    const count = await page.locator('#absent').evaluate((element) => element.getClientRects().length);
    assert.equal(count, 0);
    assert.equal(await page.locator('#absent').count(), 1, 'hidden element remains in DOM');
    await page.addStyleTag({ content: '#row { visibility: hidden; }' });
    near((await rect(page, '#row')).height, 40, 'hidden visibility preserves height');
    return 'inline width < 120; inline-block 120x40; block 120x40; none: 0 boxes; hidden: height 40';
  }
  if (name === 'flow.html') {
    const lines: string[] = [];
    for (const [position, bY, cY, frameHeight] of [
      ['static', 40, 80, 120], ['relative', 50, 80, 120], ['absolute', 10, 40, 80],
    ] as const) {
      await page.locator('#b').evaluate((element, value) => {
        (element as HTMLElement).style.position = value;
      }, position);
      const frame = await rect(page, '#frame');
      const b = await rect(page, '#b');
      const c = await rect(page, '#c');
      near(b.y - frame.y, bY, `${position}: B top`);
      near(c.y - frame.y, cY, `${position}: C top`);
      near(frame.height, frameHeight, `${position}: frame height`);
      lines.push(`${position}: B=${bY}, C=${cY}, frame=${frameHeight}`);
    }
    return lines.join('\n');
  }
  if (name === 'scroll.html') {
    const results: string[] = [];
    for (const [scroll, expectedY] of [[0, 60], [100, 0], [340, -20]]) {
      await page.locator('#scroller').evaluate((element, value) => { element.scrollTop = value; }, scroll);
      const scroller = await rect(page, '#scroller');
      const heading = await rect(page, '#heading');
      near(heading.y - scroller.y, expectedY, `heading at scroll ${scroll}`);
      results.push(`panel scroll=${scroll}: heading top=${expectedY}`);
    }
    const before = await rect(page, '#help');
    await page.evaluate(() => window.scrollTo(0, 200));
    assert.equal(await page.evaluate(() => window.scrollY), 200, 'outer page really scrolled');
    const after = await rect(page, '#help');
    near(after.y, before.y, 'fixed link stays at viewport offset');
    const viewport = page.viewportSize()!;
    near(viewport.height - after.bottom, 8, 'fixed bottom inset');
    near(viewport.width - after.right, 8, 'fixed right inset');
    return results.concat('outer scroll=200: fixed link unchanged').join('\n');
  }
  if (name === 'stack.html') {
    const hit = () => page.evaluate(() => document.elementFromPoint(20, 20)?.id);
    assert.equal(await hit(), 'banner');
    await page.locator('#card').evaluate((element) => { (element as HTMLElement).style.zIndex = '3'; });
    assert.equal(await hit(), 'badge');
    return 'card z-index=1: banner on top; card z-index=3: badge on top';
  }
  if (name === 'card.html') {
    const card = await rect(page, '.card');
    const badge = await rect(page, '.badge');
    const heading = await rect(page, 'h2');
    // The containing block uses the inside edge of the card's 1px border.
    near(badge.y - card.y - 1, 8, 'badge top inset');
    near(card.right - 1 - badge.right, 8, 'badge right inset');
    assert.ok(badge.bottom <= heading.y, 'short status does not cover heading');
    await page.locator('.card').evaluate((element) => { (element as HTMLElement).style.position = 'static'; });
    near((await rect(page, '.badge')).y, 8, 'bug: badge falls back to initial containing block');
    await page.locator('.card').evaluate((element) => { (element as HTMLElement).style.position = 'relative'; });
    await page.locator('p').evaluate((element) => { element.textContent = 'A longer deployment report. '.repeat(35); });
    const grown = await rect(page, '.card');
    assert.ok(grown.height > card.height, 'description growth enlarges in-flow card');
    // Exercise the alternative with content too long for the overlay assumption.
    await page.locator('.badge').evaluate((element) => { element.textContent = 'Waiting for the regional review team '.repeat(8); });
    await page.addStyleTag({ content: '.badge { position: static; display: inline-block; } .card { padding-top: 16px; }' });
    const flowBadge = await rect(page, '.badge');
    const flowHeading = await rect(page, 'h2');
    assert.ok(flowBadge.bottom <= flowHeading.y, 'in-flow alternative makes room for long status');
    return 'local insets=8,8; disabled anchor top=8; description grows card; in-flow long status clears heading';
  }
  throw new Error(`No measurement implemented for ${name}`);
}

function exerciseDocument(id: string, css: string): string {
  const body = id === 'repair-badge'
    ? '<article class="card"><span class="badge">Ready</span><p>Report</p></article><p id="after">After</p>'
    : '<p><span id="before">Before</span> <span class="status">Ready</span> <span id="after">After</span></p><div class="dismissed">Dismissed</div>';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Exercise fixture</title><style>
    :root { color-scheme: light dark; }
    body { margin: 32px; font: 16px/24px sans-serif; }
    .card { width: 200px; min-height: 80px; padding: 40px 8px 8px; }
    ${css}
  </style></head><body>${body}</body></html>`;
}

async function exerciseGeometry(page: Page, id: string): Promise<boolean> {
  if (id === 'repair-badge') {
    const card = await rect(page, '.card');
    const badge = await rect(page, '.badge');
    const after = await rect(page, '#after');
    const position = await page.locator('.card').evaluate((element) => getComputedStyle(element).position);
    return Math.abs(badge.y - card.y - 8) < 0.6
      && Math.abs(card.right - badge.right - 8) < 0.6
      && after.y >= card.bottom && position === 'relative';
  }
  if (id === 'size-status') {
    const status = await rect(page, '.status');
    const before = await rect(page, '#before');
    const after = await rect(page, '#after');
    const missing = await page.locator('.dismissed').evaluate((element) => element.getClientRects().length === 0);
    return Math.abs(status.width - 96) < 0.6 && Math.abs(status.height - 32) < 0.6
      && Math.abs(before.y - after.y) < 0.6 && before.right <= status.x && status.right <= after.x && missing;
  }
  throw new Error(`Unknown exercise ${id}`);
}

const args = process.argv.slice(2);
const staticOnly = args.includes('--static');
const requested = args.filter((arg) => arg !== '--static');
for (const name of requested) {
  assert.ok(expectedNames.includes(name) || name === 'exercises', `Unknown case: ${name}`);
}
const selected = requested.length ? examples.filter((example) => requested.includes(example.name)) : examples;
const checkExercises = staticOnly || requested.length === 0 || requested.includes('exercises');
const exerciseResults = checkExercises ? exerciseChecks() : [];

if (staticOnly) {
  console.log(`Static checks passed: ${examples.length} complete HTML documents; ${exercises.length} exercise solutions pass and starters fail.`);
} else {
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    console.log(`Chromium ${browser.version()} (installed version may vary)`);
    for (const width of [1440, 390]) {
      for (const colorScheme of ['light', 'dark'] as const) {
        const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme });
        try {
          const page = await context.newPage();
          const errors: string[] = [];
          page.on('pageerror', (error) => errors.push(error.message));
          for (const example of selected) {
            await page.setContent(example.html);
            await page.evaluate(() => window.scrollTo(0, 0));
            console.log(`[${width}px ${colorScheme}] ${example.name}\n${await checkExample(page, example.name)}`);
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
            assert.equal(overflow, false, `${example.name}: no horizontal page overflow`);
          }
          for (const exercise of exerciseResults) {
            for (const variant of ['solution', 'starter'] as const) {
              await page.setContent(exerciseDocument(exercise.id, exercise[variant]));
              const passed = await exerciseGeometry(page, exercise.id);
              assert.equal(passed, variant === 'solution', `${exercise.id}: ${variant} geometry`);
            }
            console.log(`[${width}px ${colorScheme}] ${exercise.id}: browser solution passes; starter fails`);
          }
          assert.deepEqual(errors, [], 'No browser script errors');
        } finally {
          await context.close();
        }
      }
    }
    console.log('Browser checks passed.');
  } catch (error) {
    console.error(`Browser verification did not complete: ${String(error).split('\n')[0]}`);
    process.exitCode = 1;
  } finally {
    await browser?.close();
  }
}
