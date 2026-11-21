// Run from the repository root; dependencies come from the repository installation.
// Generated tool caches stay in the OS temporary directory. --browser needs Chrome.
// --bundle-only compiles every React example and debugging variant without launching Chrome.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { parse } from 'yaml';
import { transform } from 'sucrase';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { ensureTools, toolRequire } from './verification-tools.ts';

ensureTools({ 'happy-dom': '21.0.4' });
const { Window } = toolRequire('happy-dom');
const dom = new Window();
for (const name of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'Event', 'MouseEvent']) {
  Object.defineProperty(globalThis, name, { value: name === 'window' ? dom : dom[name], configurable: true });
}
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const { createRoot } = await import('react-dom/client');
const { act } = await import('react');

const folder = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const mdx = readFileSync(join(folder, 'index.mdx'), 'utf8');
const fences = [...mdx.matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```/gm)]
  .map(match => ({ lang: match[1], meta: match[2], code: match[3].trimEnd() }));
const { verifyFigures } = await import('./verify-figures.ts');
await verifyFigures(mdx, dom);
function execute(code: string, jsx = false) {
  const output: string[] = [];
  const exports = {};
  const module = { exports };
  const js = transform(code, {
    transforms: jsx ? ['typescript', 'jsx', 'imports'] : ['typescript', 'imports'],
    jsxRuntime: 'automatic', production: true,
  }).code;
  runInNewContext(js, {
    module, exports, require,
    document: dom.document, window: dom, Event: dom.Event,
    console: { log: (...args: unknown[]) => output.push(args.map(String).join(' ')) },
  });
  return { output: output.join('\n'), lines: output, exports: module.exports as Record<string, any> };
}

let cells = 0;
for (const [i, fence] of fences.entries()) {
  if (fence.lang !== 'ts' || !/\brun\b/.test(fence.meta)) continue;
  assert.equal(fences[i + 1].lang, 'output');
  assert.equal(execute(fence.code).output, fences[i + 1].code);
  cells++;
}
console.log(`${cells} TypeScript cell outputs match`);

const quiz = parse(readFileSync(join(folder, 'quiz.yaml'), 'utf8'));
for (const question of quiz.questions) {
  if (question.type === 'output') {
    assert.equal(execute(question.code).output, question.options.find(option => option.correct).text);
  }
}
console.log('Quiz output matches the correct option');

const exercises = parse(readFileSync(join(folder, 'exercises.yaml'), 'utf8')).exercises;
const python = `
import json, sys
exercises = json.load(sys.stdin)
for exercise in exercises:
    if not exercise.get("tests"):
        continue
    for variant in ("solution", "starter"):
        scope = {}
        exec(exercise[variant], scope)
        exec(exercise["tests"], scope)
        outcomes = []
        failures = []
        for name, test in list(scope.items()):
            if name.startswith("test_") and callable(test):
                try:
                    test()
                    outcomes.append(True)
                except Exception as error:
                    outcomes.append(False)
                    failures.append(name + ": " + type(error).__name__ + ": " + str(error))
        assert outcomes, "No tests found"
        if variant == "solution":
            assert all(outcomes), exercise["id"] + " solution failed: " + "; ".join(failures)
        else:
            assert not all(outcomes), exercise["id"] + " starter passed everything"
        print(exercise["id"] + " " + variant + ": " + str(sum(outcomes)) + "/" + str(len(outcomes)) + " tests pass")
`;
const py = spawnSync('python3', ['-I', '-c', python], {
  input: JSON.stringify(exercises), encoding: 'utf8',
});
assert.equal(py.status, 0, py.stderr || py.stdout);
process.stdout.write(py.stdout);

// Check the same exercise code in the runtime used by the lesson's exercise runner.
const { loadPyodide } = await import('pyodide');
const pyodideOutput: string[] = [];
const pyodide = await loadPyodide({ stdout: line => pyodideOutput.push(line) });
pyodide.globals.set('exercise_json', JSON.stringify(exercises));
await pyodide.runPythonAsync(python.replace(
  'exercises = json.load(sys.stdin)', 'exercises = json.loads(exercise_json)',
));
assert.equal(pyodideOutput.join('\n'), py.stdout.trimEnd());
console.log(`Pyodide (Python ${pyodide.runPython('sys.version.split()[0]')}) matches all exercise outcomes`);

const apps = fences.filter(f => f.lang === 'tsx');
assert.equal(apps.length, 2, 'Update verification when adding another application');
assert.equal(cells, 2, 'Every executable TypeScript fence must be checked');
const probe = fences.find(f => f.meta.includes('title="reuse-probe.ts"'))!;
assert.ok(probe, 'The four-variant probe must be verified');
// Type-check virtual source files without creating them on disk.
const sources = new Map(apps.map((app, i) => [join(folder, `example-${i}.tsx`), app.code]));
sources.set(join(folder, 'reuse-probe.ts'), probe.code);
const reading = exercises.find(ex => ex.id === 'stale-filter').prompt.match(/```tsx\n([\s\S]*?)```/)[1];
sources.set(join(folder, 'reading.tsx'), reading);
const fixedReading = reading.replace('[products]', '[products, query]');
assert.notEqual(reading, fixedReading);
sources.set(join(folder, 'reading-fixed.tsx'), fixedReading);
const staleDemo = apps[0].code.replace('[query]', '[]');
assert.notEqual(staleDemo, apps[0].code);
sources.set(join(folder, 'stale-demo.tsx'), staleDemo);
const options: ts.CompilerOptions = {
  noEmit: true, strict: true, skipLibCheck: true,
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  jsx: ts.JsxEmit.ReactJSX, types: ['react', 'react-dom'],
};
const host = ts.createCompilerHost(options);
const originalRead = host.readFile.bind(host);
const originalExists = host.fileExists.bind(host);
host.readFile = path => sources.get(path) ?? originalRead(path);
host.fileExists = path => sources.has(path) || originalExists(path);
host.getSourceFile = (path, languageVersion) => {
  const source = host.readFile(path);
  return source === undefined ? undefined : ts.createSourceFile(path, source, languageVersion, true);
};
const program = ts.createProgram([...sources.keys()], options, host);
const diagnostics = ts.getPreEmitDiagnostics(program);
assert.equal(diagnostics.length, 0, ts.formatDiagnosticsWithColorAndContext(diagnostics, {
  getCurrentDirectory: () => folder, getCanonicalFileName: path => path, getNewLine: () => '\n',
}));
console.log('Six React sources (including the reuse probe) type-check in strict mode');

const Search = execute(reading, true).exports.default;
const searchHtml = renderToStaticMarkup(createElement(Search, {
  products: ['Pencil', 'Pen', 'Notebook'],
}));
assert.match(searchHtml, /<p>Pencil, Pen, Notebook<\/p>/);
console.log('Code-reading component: initial matches are Pencil, Pen, Notebook');

for (const app of apps) {
  const Component = execute(app.code, true).exports.default;
  const html = renderToStaticMarkup(createElement(Component));
  const paragraphs = [...html.matchAll(/<p>(.*?)<\/p>/g)].map(match => match[1]);
  const count = [...html.matchAll(/<li[ >]/g)].length;
  const name = /title="(.*?)\.tsx"/.exec(app.meta)![1];
  const summary = `${name}: ${paragraphs.join('; ')}; mounted rows: ${count}`;
  const expected = fences[fences.indexOf(app) + 1];
  assert.equal(expected.lang, 'output');
  assert.equal(summary, expected.code);
  console.log(summary);
}

// DOM updates use real React client rendering; Happy DOM supplies no layout or paint.
const container = dom.document.createElement('div');
dom.document.body.append(container);
const counts = execute(probe.code);
await act(async () => counts.exports.runReuseProbe(container));
assert.equal(counts.lines.join('\n'), fences[fences.indexOf(probe) + 1].code);
console.log(counts.lines.join('\n'));

async function mount(source: string, props = {}) {
  const compiled = execute(source, true);
  const root = createRoot(container);
  await act(async () => root.render(createElement(compiled.exports.default, props)));
  return { root, compiled };
}
async function input(index: number, value: string) {
  const element = container.querySelectorAll('input')[index];
  await act(async () => {
    Object.getOwnPropertyDescriptor(dom.HTMLInputElement.prototype, 'value')!.set!.call(element, value);
    element.dispatchEvent(new dom.Event('input', { bubbles: true }));
  });
  assert.equal(element.value, value);
}
async function scroll(offset: number) {
  const region = container.querySelector('[role="region"]');
  await act(async () => {
    region.scrollTop = offset;
    region.dispatchEvent(new dom.Event('scroll'));
  });
}
async function click(element: any) { await act(async () => element.click()); }
const rowCount = () => container.querySelectorAll('li').length;
const memoSource = apps[0].code.replace(
  'function ProductList({ rows, onPick }: ListProps) {',
  'function ProductList({ rows, onPick }: ListProps) { console.log("list called");',
);
assert.notEqual(memoSource, apps[0].code);
{
  const { root, compiled } = await mount(memoSource);
  const before = compiled.lines.length;
  await input(1, 'Tomorrow');
  assert.equal(compiled.lines.length, before, 'Note edits skip the memoized list body');
  await input(0, 'pen');
  assert.equal(rowCount(), 2);
  assert.equal(compiled.lines.length, before + 1);
  await click(container.querySelectorAll('button')[1]);
  assert.match(container.textContent, /Selected: Pen/);
  await input(0, 'zzz');
  assert.equal(rowCount(), 0);
  await input(0, '');
  assert.equal(rowCount(), 3);
  await act(async () => root.unmount());
}

const measurements: string[] = [];
for (const windowed of [true, false]) {
  console.log(`Checking ${windowed ? 'windowed' : 'full-list'} DOM updates`);
  const { root, compiled } = await mount(apps[1].code);
  if (!windowed) await click(container.querySelector('input[type="checkbox"]'));
  assert.equal(rowCount(), windowed ? 12 : 10000);
  compiled.lines.length = 0; // Exclude mounts and the mode toggle from the measurement.
  await scroll(321);
  assert.equal(rowCount(), windowed ? 15 : 10000);
  assert.equal(compiled.lines.length, 1, 'One scroll should produce one Profiler update');
  assert.match(compiled.lines[0], /^Catalog update: \d+\.\d{2} ms render$/);
  measurements.push(`${windowed ? 'Windowed (15 mounted)' : 'Full list (10000 mounted)'}: scroll 0 -> 321 px`, compiled.lines[0]);
  console.log(measurements.slice(-2).join('\n'));
  const region = container.querySelector('[role="region"]');
  const ul = container.querySelector('ul');
  const retained = container.querySelector('li');
  await input(1, 'Tomorrow');
  assert.equal(compiled.lines.length, 2); // The Profiler includes the parent note update.
  assert.equal(container.querySelector('li'), retained);
  await input(0, windowed ? 'product' : '00000');
  assert.equal(container.querySelector('[role="region"]'), region, 'Search must not remount the list');
  assert.equal(container.querySelector('ul'), ul);
  if (!windowed) assert.equal(container.querySelector('li'), retained, 'Matching rows must survive full-list search');
  assert.equal(region.scrollTop, 0);
  assert.equal(rowCount(), windowed ? 12 : 1);
  if (!windowed) {
    await input(0, 'no-such-product');
    assert.equal(rowCount(), 0);
    await act(async () => root.unmount());
    continue;
  }
  await scroll(319680);
  if (windowed) {
    assert.equal(rowCount(), 12);
    assert.equal(container.querySelector('li').getAttribute('aria-posinset'), '9989');
  }
  await click(container.querySelectorAll('button')[rowCount() - 1]);
  await input(0, '09999');
  assert.equal(rowCount(), 1);
  assert.equal(region.scrollTop, 0);
  assert.match(container.textContent, /Selected: Product 09999/);
  await input(0, 'no-such-product');
  assert.equal(rowCount(), 0);
  await input(0, '');
  assert.equal(rowCount(), windowed ? 12 : 10000);
  await scroll(321);
  await click(container.querySelector('input[type="checkbox"]'));
  assert.equal(region.scrollTop, 0);
  assert.equal(rowCount(), windowed ? 10000 : 12);
  await act(async () => root.unmount());
}
const timing = fences.find(f => f.meta.includes('Scroll comparison — scripted Node'));
{
  assert.ok(timing, 'Paste the real timing output into the lesson');
  // Timings vary; compare the labels, phase, units and numeric structure, never exact ms.
  const normalize = (value: string) => value.replace(/\d+\.\d{2} ms render/g, '<duration> ms render');
  assert.equal(normalize(measurements.join('\n')), normalize(timing.code));
}

for (const [i, source] of [reading, fixedReading].entries()) {
  const { root, compiled } = await mount(source, { products: ['Pencil', 'Pen', 'Notebook'] });
  for (const [query, expected] of [['pen', 'Pencil, Pen'], ['zzz', ''], ['', 'Pencil, Pen, Notebook']]) {
    await input(0, query);
    assert.equal(container.querySelector('p').textContent, i === 0 ? 'Pencil, Pen, Notebook' : expected);
  }
  await act(async () => root.render(createElement(compiled.exports.default, { products: ['Pen', 'Marker'] })));
  assert.equal(container.querySelector('p').textContent, 'Pen, Marker');
  await act(async () => root.unmount());
}
{
  const { root } = await mount(staleDemo);
  await input(0, 'pen');
  assert.equal(rowCount(), 3);
  await act(async () => root.unmount());
}
container.remove();
console.log('DOM updates pass: memo reuse, search, selection, scroll windows, reset without remount, stale bug/fix');

if (process.argv.includes('--tooling')) {
  const { verifyTooling } = await import('./verify-tooling.ts');
  await verifyTooling(fences, dom);
}

if (process.argv.includes('--browser') || process.argv.includes('--bundle-only')) {
  const { rolldown } = await import('rolldown');
  const { chromium } = await import('playwright');
  // Compile an in-memory browser bundle; there is no server, cache directory or build output.
  async function bundle(source: string, readingExercise = false) {
    const entryId = join(folder, 'virtual-entry.js');
    const appId = join(folder, 'virtual-app.js');
    const built = await rolldown({
      input: entryId, platform: 'browser',
      transform: { define: { 'process.env.NODE_ENV': JSON.stringify('development') } },
      plugins: [{
        name: 'lesson-in-memory',
        resolveId(id) {
          if (id === entryId || id === appId) return id;
          if (id === './virtual-app.js') return appId;
        },
        load(id) {
          if (id === appId) return transform(source, {
            transforms: ['typescript', 'jsx'], jsxRuntime: 'automatic', production: true,
          }).code;
          if (id === entryId) return `
            import { createElement } from 'react';
            import { createRoot } from 'react-dom/client';
            import App from './virtual-app.js';
            const root = createRoot(document.getElementById('root'));
            ${readingExercise ? `
            const products = ['Pencil', 'Pen', 'Notebook'];
            root.render(createElement(App, { products }));
            window.replaceProducts = () => root.render(createElement(App, { products: ['Pen', 'Pencil', 'Marker'] }));
            ` : "root.render(createElement(App));"}
          `;
        },
      }],
    });
    try {
      const result = await built.generate({ format: 'iife' });
      return result.output.filter(item => item.type === 'chunk').map(item => item.code).join('\n');
    } finally {
      await built.close();
    }
  }
  const bundles = await Promise.all(apps.map(app => bundle(app.code)));
  const readingBundles = await Promise.all([reading, fixedReading].map(source => bundle(source, true)));
  const staleBundle = await bundle(staleDemo);
  console.log('Five browser bundles compile (two apps, code-reading bug/fix, stale-search demo)');
  if (process.argv.includes('--browser')) {
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
      const { expect } = await import('@playwright/test');
      const page = await browser.newPage();
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        for (const colorScheme of ['light', 'dark'] as const) {
          await page.emulateMedia({ colorScheme });
          for (const [i, script] of bundles.entries()) {
            await page.goto('about:blank');
            await page.setContent('<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>:root{color-scheme:light dark}label{display:block}body{margin:8px}</style></head><body><div id="root"></div></body></html>');
            await page.addScriptTag({ content: script });
            await expect(page.locator('li')).toHaveCount(i === 0 ? 3 : 12);
            await page.getByLabel('Note', { exact: true }).fill('Deliver tomorrow');
            await expect(page.getByLabel('Note', { exact: true })).toHaveValue('Deliver tomorrow');
            await expect(page.locator('li')).toHaveCount(i === 0 ? 3 : 12);
            if (i === 0) {
              await page.getByLabel('Search', { exact: true }).fill('pen');
              await expect(page.locator('li')).toHaveCount(2);
              await page.getByRole('button', { name: 'Pen', exact: true }).click();
              await expect(page.getByText('Selected: Pen', { exact: true })).toBeVisible();
            } else {
              const region = page.getByRole('region', { name: 'Products', exact: true });
              await region.evaluate(element => { element.scrollTop = 321; });
              await expect(page.locator('li')).toHaveCount(15);
              await expect(page.locator('li').first()).toHaveAttribute('aria-posinset', '9');
              await expect(page.locator('li').last()).toHaveAttribute('aria-posinset', '23');
              await expect(page.locator('li').first()).toHaveAttribute('aria-setsize', '10000');
              await region.evaluate(element => { element.scrollTop = element.scrollHeight; });
              await expect(page.locator('li').last()).toHaveText('Product 09999');
              await expect(page.locator('li')).toHaveCount(12);
              await page.getByRole('button', { name: 'Product 09999', exact: true }).click();
              await page.getByLabel('Search', { exact: true }).fill('09999');
              await expect(page.locator('li')).toHaveCount(1);
              await expect.poll(() => region.evaluate(element => element.scrollTop)).toBe(0);
              await expect(page.getByText('Selected: Product 09999', { exact: true })).toBeVisible();
              await page.getByLabel('Search', { exact: true }).fill('');
              await page.getByLabel('Window rows', { exact: true }).uncheck();
              await expect(page.locator('li')).toHaveCount(10000);
              await page.getByLabel('Window rows', { exact: true }).check();
              await expect(page.locator('li')).toHaveCount(12);
            }
            await page.getByLabel('Search', { exact: true }).fill('no-such-product');
            await expect(page.locator('li')).toHaveCount(0);
            await expect(page.getByText('0 matches', { exact: true })).toBeVisible();
            await page.getByLabel('Search', { exact: true }).fill('');
            await expect(page.locator('li')).toHaveCount(i === 0 ? 3 : 12);
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
          }
        }
      }
      // Run the intentionally stale component and its answer through the same interactions.
      for (const [i, script] of readingBundles.entries()) {
        await page.goto('about:blank');
        await page.setContent('<div id="root"></div>');
        await page.addScriptTag({ content: script });
        const query = page.getByLabel('Search', { exact: true });
        await expect(page.locator('p')).toHaveText('Pencil, Pen, Notebook');
        await query.fill('pen');
        await expect(query).toHaveValue('pen');
        await expect(page.locator('p')).toHaveText(i === 0 ? 'Pencil, Pen, Notebook' : 'Pencil, Pen');
        await query.fill('zzz');
        await expect(page.locator('p')).toHaveText(i === 0 ? 'Pencil, Pen, Notebook' : '');
        await query.fill('');
        await expect(page.locator('p')).toHaveText('Pencil, Pen, Notebook');
        await page.evaluate(() => (window as unknown as { replaceProducts: () => void }).replaceProducts());
        await expect(page.locator('p')).toHaveText('Pen, Pencil, Marker');
      }
      await page.goto('about:blank');
      await page.setContent('<div id="root"></div>');
      await page.addScriptTag({ content: staleBundle });
      await page.getByLabel('Search', { exact: true }).fill('pen');
      await expect(page.getByLabel('Search', { exact: true })).toHaveValue('pen');
      await expect(page.locator('li')).toHaveCount(3);
      assert.deepEqual(errors, []);
      console.log('Browser interactions pass at 390px and 1440px in light and dark modes');
      console.log('Code-reading bug/fix and stale-search debugging demonstration behave as described');
    } finally {
      await browser.close();
    }
  }
}
