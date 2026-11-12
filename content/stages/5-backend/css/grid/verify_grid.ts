/**
 * Run from the repository root with Node 22+ and the existing dependencies.
 * No generated files: fixtures and the local Pyodide server stay in memory.
 * --syntax checks Python parsing without launching a browser.
 * --lab filename.html checks one document extracted from index.mdx.
 * --diagrams checks Mermaid parsing and rendering in a real browser.
 * --exercises checks all browser exercise solutions AND failing starters.
 * No arguments runs every browser check, including the placement diagram.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { chromium, type Page } from 'playwright';
import YAML from 'yaml';

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, 'index.mdx'), 'utf8');
const labs = new Map(
  [...source.matchAll(/```html title="([^"]+)"\n([\s\S]*?)\n```/g)]
    .map((match) => [match[1], match[2]]),
);
type Exercise = { id: string; starter?: string; solution?: string; tests?: string };
const exercises: Exercise[] = YAML.parse(readFileSync(join(here, 'exercises.yaml'), 'utf8')).exercises;
const coding = exercises.filter((exercise) => exercise.tests);
const args = process.argv.slice(2);

function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 0.2, `Expected ${expected}px, got ${actual}px`);
}

async function boxes(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((elements) => elements.map((element) => {
    const rect = element.getBoundingClientRect();
    return { x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom, width: rect.width };
  }));
}

async function checkLab(page: Page, name: string) {
  const html = labs.get(name);
  assert.ok(html, `Unknown lab: ${name}`);
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.setContent(html);
  if (name === 'first-grid.html') {
    const [a, b, c] = await boxes(page, '.board > div');
    close(a.width, 120);
    close(b.x - a.right, 12);
    close(c.x, a.x);
    assert.ok(c.y > a.y);
    console.log(`${name}: columns 120px, 120px; C starts row 2`);
  } else if (name === 'cards.html') {
    const [a, b, c, d] = await boxes(page, '.cards > article');
    for (const box of [a, b, c, d]) close(box.width, 580 / 3);
    close(b.x - a.right, 20);
    close(c.x - b.right, 20);
    close(d.x, a.x);
    assert.ok(d.y > a.y);
    console.log(`${name}: each card ${a.width.toFixed(2)}px; CSS starts row 2`);
  } else if (name === 'areas.html') {
    const [title, nav, main, footer] = await boxes(page, '.page > *');
    close(title.width, 620);
    close(footer.width, 620);
    close(nav.width, 140);
    close(main.width, 460);
    close(nav.y, main.y);
    close(main.x - nav.right, 20);
    assert.ok(footer.y > main.y);
    console.log(`${name}: navigation ${nav.width}px; main ${main.width}px; header/footer span both`);
  } else if (name === 'overflow.html') {
    const [parent] = await boxes(page, '.grid');
    const [a, b] = await boxes(page, '.grid > div');
    close(a.width, 200);
    close(b.right - parent.right, 20);
    await page.addStyleTag({ content: '.grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }' });
    const [fixedA, fixedB] = await boxes(page, '.grid > div');
    close(fixedA.width, 190);
    close(fixedB.right, parent.right);
    console.log(`${name}: overflow before ${(b.right - parent.right).toFixed(0)}px; after ${(fixedB.right - parent.right).toFixed(0)}px`);
  } else if (name === 'catalog.html') {
    for (const width of [1000, 390, 200]) {
      await page.setViewportSize({ width, height: 800 });
      const [parent] = await boxes(page, '.catalog');
      const cards = await boxes(page, '.catalog > article');
      close(parent.width, width - 32);
      const columns = cards.filter((box) => Math.abs(box.y - cards[0].y) < 0.2).length;
      assert.equal(columns, width === 1000 ? 3 : 1);
      for (const box of cards) assert.ok(box.right <= parent.right + 0.2);
      console.log(`${name}: viewport ${width}px; ${columns} column(s); card ${cards[0].width.toFixed(2)}px`);
    }
    await page.setViewportSize({ width: 1000, height: 800 });
    await page.locator('.catalog > article').last().evaluate((element) => element.remove());
    const [fit] = await boxes(page, '.catalog > article');
    close(fit.width, 476);
    await page.addStyleTag({ content: '.catalog { grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr)); }' });
    const [fill] = await boxes(page, '.catalog > article');
    close(fill.width, 312);
    console.log(`${name}: two items, auto-fit ${fit.width}px; auto-fill ${fill.width}px`);
  }
}

async function checkPlacement(page: Page) {
  await page.setContent('<style>.grid{display:grid;width:300px;grid-template-columns:repeat(3,100px)}.a{grid-column:1/3;grid-row:1}</style><div class="grid"><div class="a">A</div><div>B</div><div>C</div><div>D</div></div>');
  const [a, b, c, d] = await boxes(page, '.grid > div');
  close(a.width, 200);
  close(b.x, a.right);
  close(b.y, a.y);
  close(c.x, a.x);
  close(d.x - c.x, 100);
  close(d.y, c.y);
  assert.ok(c.y > a.y);
  console.log('Placement diagram and exercise: A spans two columns; B completes row 1; C/D start row 2');
}

async function checkDiagrams(page: Page) {
  await page.setContent('<!doctype html><html lang="en"><title>Grid diagrams</title><body></body></html>');
  const bundle = join(dirname(fileURLToPath(import.meta.resolve('mermaid'))), 'mermaid.min.js');
  await page.addScriptTag({ path: bundle });
  const diagrams = [...source.matchAll(/```mermaid[^\n]*\n([\s\S]*?)\n```/g)].map((match) => match[1]);
  for (const theme of ['default', 'dark']) {
    await page.evaluate(async ({ diagrams, theme }) => {
      const mermaid = (window as any).mermaid;
      mermaid.initialize({ startOnLoad: false, theme });
      for (const [index, code] of diagrams.entries()) {
        await mermaid.parse(code);
        const { svg } = await mermaid.render(`gridDiagram${index}`, code);
        if (!svg.includes('<svg')) throw new Error('Mermaid did not produce an SVG');
      }
    }, { diagrams, theme });
    console.log(`Mermaid: ${diagrams.length} diagrams parse and render in ${theme} theme`);
  }
}

async function checkExercises(page: Page) {
  // Only the installed runtime directory is served, and only on loopback.
  const runtimeDir = dirname(fileURLToPath(import.meta.resolve('pyodide')));
  const server = createServer((request, response) => {
    const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
    if (pathname === '/') {
      response.setHeader('Content-Type', 'text/html');
      response.end('<!doctype html><html lang="en"><title>Grid exercise verifier</title><body></body></html>');
      return;
    }
    const name = pathname.slice(1);
    if (basename(name) !== name) {
      response.writeHead(404).end();
      return;
    }
    try {
      const content = readFileSync(join(runtimeDir, name));
      const mime = name.endsWith('.mjs') || name.endsWith('.js') ? 'text/javascript'
        : name.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream';
      response.setHeader('Content-Type', mime);
      response.end(content);
    } catch {
      response.writeHead(404).end();
    }
  });
  try {
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const url = `http://127.0.0.1:${address.port}/`;
    await page.goto(url);
    await page.evaluate(async (url) => {
      const { loadPyodide } = await import(`${url}pyodide.mjs`);
      (window as any).gridPython = await loadPyodide({ indexURL: url });
    }, url);
    console.log('Exercise runtime:', await page.evaluate(async () =>
      (window as any).gridPython.runPythonAsync('import sys; sys.version.split()[0]')));
    for (const exercise of coding) {
      for (const variant of ['solution', 'starter'] as const) {
        const result = await page.evaluate(async ({ code, tests }) => {
          const py = (window as any).gridPython;
          py.globals.set('grid_code', code);
          py.globals.set('grid_tests', tests);
          return JSON.parse(await py.runPythonAsync(`
import json
ns = {"__name__": "__exercise__"}
exec(compile(grid_code, "grid_candidate.py", "exec"), ns)
exec(compile(grid_tests, "grid_tests.py", "exec"), ns)
results = []
for name, fn in list(ns.items()):
    if name.startswith("test_") and callable(fn):
        try:
            fn()
            results.append({"name": name, "passed": True})
        except AssertionError as error:
            results.append({"name": name, "passed": False, "message": str(error)})
json.dumps(results)
`));
        }, { code: exercise[variant], tests: exercise.tests });
        assert.ok(result.length, `${exercise.id} has no tests`);
        const failures = result.filter((test: { passed: boolean }) => !test.passed);
        if (variant === 'solution') assert.deepEqual(failures, [], JSON.stringify(result));
        else assert.ok(failures.length, `${exercise.id}: starter unexpectedly passes`);
        console.log(`${exercise.id} ${variant}: ${result.length - failures.length}/${result.length} tests pass`);
      }
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

async function main() {
  if (args.includes('--syntax')) {
    const snippets = coding.flatMap((exercise) => [exercise.starter, exercise.solution, exercise.tests]);
    const result = spawnSync('python3', ['-I', '-c', 'import ast,json,sys\nfor source in json.load(sys.stdin): ast.parse(source)\nprint("Exercise Python syntax: all snippets parse")'], {
      input: JSON.stringify(snippets), encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    process.stdout.write(result.stdout);
    assert.equal(labs.size, 5);
    console.log('HTML fixtures: five complete documents extracted');
    return;
  }
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    console.log('Browser:', browser.version());
    const page = await browser.newPage();
    if (args[0] === '--lab') await checkLab(page, args[1]);
    else if (args[0] === '--exercises') await checkExercises(page);
    else if (args[0] === '--diagrams') await checkDiagrams(page);
    else {
      assert.equal(args.length, 0, 'Use --syntax, --lab filename.html, --exercises, --diagrams, or no arguments');
      for (const name of labs.keys()) await checkLab(page, name);
      await checkPlacement(page);
      await checkDiagrams(page);
      await checkExercises(page);
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error.message.split('\n')[0]);
  process.exitCode = 1;
});
