/** Run from the repository root. Reads lesson files; writes no generated files. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { transform } from 'sucrase';
import ts from 'typescript';
import YAML from 'yaml';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);
const folder = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(folder, 'index.mdx'), 'utf8');
const examples = [...source.matchAll(/```tsx title="([^"]+)"\n([\s\S]*?)\n```[\s\S]*?```output\n([\s\S]*?)\n```/g)]
  .map(match => ({ title: match[1], code: match[2], expected: match[3] }));
assert.equal(examples.length, 6, 'Expected six titled TSX examples and output blocks');
assert.equal([...source.matchAll(/^```tsx title="/gm)].length, examples.length, 'Every titled TSX example needs output');
assert.equal(new Set(examples.map(example => example.title)).size, examples.length, 'Example titles must be unique');

type Exercise = { id: string; kind: string; tests?: string; starter?: string; solution?: string };
const { exercises }: { exercises: Exercise[] } = YAML.parse(readFileSync(join(folder, 'exercises.yaml'), 'utf8'));

function compile(code: string): string {
  return transform(code, {
    transforms: ['typescript', 'jsx', 'imports'], jsxRuntime: 'automatic', production: true,
  }).code;
}

function typecheck(code: string, index: string): void {
  const filename = join(folder, `virtual-${index}.tsx`);
  const options: ts.CompilerOptions = {
    strict: true, noEmit: true, skipLibCheck: true, target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext,
    jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, types: ['react'],
  };
  const host = ts.createCompilerHost(options);
  const original = host.getSourceFile.bind(host);
  host.getSourceFile = (file, language, onError, createNew) => file === filename
    ? ts.createSourceFile(file, code, language, true, ts.ScriptKind.TSX)
    : original(file, language, onError, createNew);
  const diagnostics = ts.getPreEmitDiagnostics(ts.createProgram([filename], options, host));
  assert.equal(diagnostics.length, 0, ts.formatDiagnostics(diagnostics, {
    getCanonicalFileName: file => file, getCurrentDirectory: () => process.cwd(), getNewLine: () => '\n',
  }));
}

function staticChecks(): void {
  for (const [index, example] of examples.entries()) {
    typecheck(example.code, String(index));
    const module = { exports: {} as { default: React.ComponentType } };
    new Function('require', 'module', 'exports', compile(example.code))(require, module, module.exports);
    const html = renderToStaticMarkup(React.createElement(module.exports.default));
    assert.equal(html, example.expected, `${example.title}: output differs`);
    const reused = renderToStaticMarkup(React.createElement(React.Fragment, null,
      React.createElement(module.exports.default), React.createElement(module.exports.default)));
    const ids = [...reused.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, `${example.title}: reused instances have duplicate IDs`);
    for (const match of reused.matchAll(/\b(?:for|aria-controls|aria-describedby)="([^"]+)"|href="#([^"]+)"/g)) {
      for (const id of (match[1] ?? match[2]).split(' ')) {
        assert.ok(ids.includes(id), `${example.title}: missing relationship target ${id}`);
      }
    }
    // Resolve and parse browser code; interactions are checked separately in --browser.
    new vm.Script(browserBundle(example.code + mountCode(example.title)));
    console.log(`${example.title}: type check and initial HTML passed`);
  }
  const editor = examples.find(example => example.title === 'Advanced: inline delivery note')!;
  const steps = [...source.matchAll(/^```tsx \{[\d,-]+\}\n([\s\S]*?)\n```/gm)];
  assert.equal(steps.length, 5, 'Expected five editor walkthrough steps');
  for (const step of steps) assert.equal(step[1], editor.code, 'Stepper code must match the executed editor');
  console.log(`${examples.length} examples: type checks, initial HTML, reusable IDs, and browser bundle syntax passed`);
}

function runExercise(exercise: Exercise, variant: string) {
  const answer = variant === 'starter' || variant === 'solution'
    ? exercise[variant]
    : readFileSync(resolve(process.cwd(), variant), 'utf8');
  assert.ok(exercise.tests && answer, `${exercise.id}: missing answer or tests`);
  const names = [...exercise.tests.matchAll(/function (test_\w+)\(/g)].map(match => match[1]);
  assert.ok(names.length > 0, `${exercise.id}: no test functions`);
  assert.equal(new Set(names).size, names.length, `${exercise.id}: duplicate test names`);
  const code = answer + '\n' + exercise.tests;
  typecheck(code + '\nexport {};', exercise.id);
  return names.map(name => {
    // A fresh context prevents one test's state from hiding another test's failure.
    const context = vm.createContext({});
    vm.runInContext(compile(code), context, { timeout: 1000 });
    try {
      vm.runInContext(`${name}()`, context, { timeout: 1000 });
      return { name, passed: true, message: '' };
    } catch (error) {
      return { name, passed: false, message: String(error) };
    }
  });
}

function exerciseChecks(): void {
  let count = 0;
  for (const exercise of exercises.filter(item => item.tests || ['coding', 'debugging'].includes(item.kind))) {
    const solution = runExercise(exercise, 'solution');
    const starter = runExercise(exercise, 'starter');
    assert.deepEqual(solution.filter(result => !result.passed), [], `${exercise.id}: solution must pass`);
    assert.ok(starter.some(result => !result.passed), `${exercise.id}: starter must fail`);
    console.log(`${exercise.id}: solution ${solution.length}/${solution.length}; starter ${starter.filter(result => result.passed).length}/${starter.length}`);
    count++;
  }
  const { questions } = YAML.parse(readFileSync(join(folder, 'quiz.yaml'), 'utf8'));
  for (const question of questions.filter((item: { type: string }) => item.type === 'output')) {
    const output: string[] = [];
    typecheck(question.code + '\nexport {};', question.id);
    vm.runInNewContext(compile(question.code), { console: { log: (value: string) => output.push(value) } }, { timeout: 1000 });
    assert.equal(output.join('\n'), question.options.find((option: { correct?: boolean }) => option.correct).text);
    console.log(`${question.id}: ${output.join('\n')}`);
  }
  console.log(`${count} exercises and quiz output passed`);
}

function checkAttempt(): void {
  const exercise = exercises.find(item => item.id === process.argv[3]);
  assert.ok(exercise, 'Choose a coding exercise ID from the lesson');
  const variant = process.argv[4] ?? 'starter';
  const results = runExercise(exercise, variant);
  for (const result of results) {
    console.log(`${result.passed ? 'PASS' : 'FAIL'} ${result.name}${result.message ? ': ' + result.message : ''}`);
  }
  console.log(`${exercise.id}: ${results.filter(result => result.passed).length}/${results.length} passed (${variant})`);
  if (results.some(result => !result.passed)) process.exitCode = 1;
}

function mountCode(title: string): string {
  const reuse = ['Intermediate: delivery disclosure', 'Real world: delivery name form'].includes(title);
  return '\nimport { createRoot } from "react-dom/client";\n' +
    `createRoot(document.getElementById('root')!).render(${reuse ? '<><div data-example><App /></div><div data-example><App /></div></>' : '<App />'});`;
}

/** Minimal in-memory CommonJS bundle for the installed React production runtime. */
function browserBundle(code: string): string {
  const modules: string[] = [];
  const seen = new Map<string, number>();
  function add(key: string, contents: string, localRequire: NodeJS.Require): number {
    const existing = seen.get(key);
    if (existing !== undefined) return existing;
    const id = modules.length;
    seen.set(key, id);
    modules.push('');
    const transformed = contents.replace(/require\(['"]([^'"]+)['"]\)/g, (_, name: string) => {
      const path = localRequire.resolve(name);
      const dependency = add(path, readFileSync(path, 'utf8'), createRequire(path));
      return `require(${dependency})`;
    });
    modules[id] = `function(require,module,exports){\n${transformed}\n}`;
    return id;
  }
  const entry = add('entry', compile(code), require);
  return `(() => {
    const process = { env: { NODE_ENV: 'production' } };
    const modules = [${modules.join(',\n')}];
    const cache = {};
    function require(id) {
      if (cache[id]) return cache[id].exports;
      const module = cache[id] = { exports: {} };
      modules[id](require, module, module.exports);
      return module.exports;
    }
    require(${entry});
  })();`;
}

async function browserChecks(): Promise<void> {
  const { chromium, expect } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const example of examples) {
      await page.goto('about:blank');
      await page.setContent('<!doctype html><html lang="en"><head><title>Accessibility laboratory</title></head><body><div id="root"></div></body></html>');
      await page.addScriptTag({ content: browserBundle(example.code + mountCode(example.title)) });
      if (example.title === 'Minimal: a named native action') {
        const button = page.getByRole('button', { name: 'Help', exact: true });
        await expect(button).toBeVisible();
        await page.keyboard.press('Tab');
        await expect(button).toBeFocused();
        for (const key of ['Enter', 'Space']) {
          const log = page.waitForEvent('console', { predicate: event => event.text() === 'Help requested', timeout: 5000 });
          await page.keyboard.press(key);
          await log;
        }
      } else if (example.title === 'Intermediate: delivery disclosure') {
        const buttons = page.getByRole('button', { name: 'Delivery details' });
        await expect(buttons).toHaveCount(2);
        const button = buttons.first();
        const link = page.getByRole('link', { name: 'Read delivery policy' });
        const ids = await page.locator('[id]').evaluateAll(nodes => nodes.map(node => node.id));
        assert.equal(new Set(ids).size, ids.length, 'Disclosure IDs must be unique');
        await expect(button).toHaveAttribute('aria-expanded', 'false');
        await expect(link).toHaveCount(0);
        const disclosure = page.locator('[data-example]').first();
        const collapsed = '- button "Delivery details"\n- heading "Delivery policy" [level=2]\n- paragraph: Delivery is available Monday through Friday.';
        assert.equal(await disclosure.ariaSnapshot(), collapsed);
        await page.keyboard.press('Tab');
        await expect(button).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(button).toHaveAttribute('aria-expanded', 'true');
        await expect(buttons.nth(1)).toHaveAttribute('aria-expanded', 'false');
        await expect(link).toBeVisible();
        const target = await link.getAttribute('href');
        assert.ok(target && target.startsWith('#'));
        assert.ok(ids.includes(target.slice(1)), 'Policy link must have a target');
        assert.equal(await disclosure.ariaSnapshot(), `- button "Delivery details" [expanded]\n- paragraph: Delivery takes three business days.\n- link "Read delivery policy":\n  - /url: "${target}"\n- heading "Delivery policy" [level=2]\n- paragraph: Delivery is available Monday through Friday.`);
        await expect(button).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(link).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Space');
        await expect(button).toHaveAttribute('aria-expanded', 'false');
        await expect(link).toHaveCount(0);
        await page.keyboard.press('Tab');
        await expect(buttons.nth(1)).toBeFocused();
      } else if (example.title === 'Advanced: inline delivery note') {
        const edit = page.getByRole('button', { name: 'Edit delivery note' });
        await expect(edit).toBeVisible();
        await expect(edit).not.toBeFocused();
        assert.equal(await page.evaluate(() => document.activeElement === document.body), true);
        await page.keyboard.press('Tab');
        await expect(edit).toBeFocused();
        await page.keyboard.press('Enter');
        const input = page.getByRole('textbox', { name: 'Delivery note', exact: true });
        await expect(input).toBeFocused();
        await input.selectText();
        await page.keyboard.type('Leave at side door');
        await expect(input).toBeFocused();
        await expect(input).toHaveValue('Leave at side door');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await expect(edit).toBeFocused();
        await expect(page.getByText('Leave at side door', { exact: true })).toBeVisible();
        await page.keyboard.press('Enter');
        await expect(input).toBeFocused();
        await input.fill('Discard this change');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await expect(edit).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(input).toHaveValue('Leave at side door');
      } else if (example.title === 'Real world: delivery name form') {
        const inputs = page.getByRole('textbox', { name: 'Delivery name (required)', exact: true });
        await expect(inputs).toHaveCount(2);
        const ids = await page.locator('[id]').evaluateAll(nodes => nodes.map(node => node.id));
        assert.equal(new Set(ids).size, ids.length, 'All instance IDs must be unique');
        const input = inputs.first();
        const submit = page.getByRole('button', { name: 'Set delivery name', exact: true }).first();
        await page.keyboard.press('Tab');
        await expect(input).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(submit).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(input).toHaveAttribute('aria-invalid', 'true');
        await expect(input).toHaveAccessibleDescription('Use the name on your delivery. Enter a delivery name.');
        await expect(page.getByRole('alert').first()).toHaveText('Enter a delivery name.');
        await expect(submit).toBeFocused();
        await expect(page.getByRole('status').first()).toBeEmpty();
        await expect(inputs.nth(1)).toHaveAttribute('aria-invalid', 'false');
        await page.keyboard.press('Shift+Tab');
        await expect(input).toBeFocused();
        await input.fill('   ');
        await expect(input).toHaveAttribute('aria-invalid', 'false');
        await expect(page.getByRole('alert').first()).toBeEmpty();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await expect(input).toHaveAttribute('aria-invalid', 'true');
        await expect(page.getByRole('alert').first()).toHaveText('Enter a delivery name.');
        await page.keyboard.press('Shift+Tab');
        await input.fill('  Sam  ');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await expect(input).toHaveAttribute('aria-invalid', 'false');
        await expect(input).toHaveAccessibleDescription('Use the name on your delivery.');
        await expect(page.getByRole('status').first()).toHaveText('Delivery name set to Sam.');
        await expect(submit).toBeFocused();
        await expect(inputs.nth(1)).toHaveValue('');
        await expect(page.getByRole('alert').nth(1)).toBeEmpty();
        await expect(page.getByRole('status').nth(1)).toBeEmpty();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.type('!');
        await expect(page.getByRole('status').first()).toBeEmpty();
      } else if (example.title === 'Icon-only: wrong and right names') {
        await expect(page.getByRole('button')).toHaveCount(3);
        const named = page.getByRole('button', { name: 'Close', exact: true });
        const unnamed = page.getByRole('button', { name: '', exact: true });
        await expect(named).toHaveCount(2);
        await expect(unnamed).toHaveCount(1);
        await expect(unnamed).toHaveAccessibleName('');
        for (const button of [unnamed, named.nth(0), named.nth(1)]) {
          await page.keyboard.press('Tab');
          await expect(button).toBeFocused();
        }
      } else if (example.title === 'Route change: title and heading focus') {
        const heading = page.getByRole('heading', { level: 1 });
        await expect(heading).toHaveText('Home');
        await expect(page).toHaveTitle('Home | Delivery');
        await expect(heading).not.toBeFocused();
        assert.equal(await page.evaluate(() => document.activeElement === document.body), true);
        await page.getByRole('button', { name: 'Orders', exact: true }).click();
        await expect(page).toHaveTitle('Orders | Delivery');
        await expect(heading).toHaveText('Orders');
        await expect(heading).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(page.getByRole('button', { name: 'Home', exact: true })).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page).toHaveTitle('Home | Delivery');
        await expect(heading).toHaveText('Home');
        await expect(heading).toBeFocused();
      } else {
        assert.fail(`No browser assertions for ${example.title}`);
      }
      console.log(`${example.title}: browser assertions passed`);
    }
    await page.goto('about:blank');
    await page.setContent('<!doctype html><html lang="en"><head><title>Lesson diagrams</title></head><body></body></html>');
    await page.addScriptTag({ path: require.resolve('mermaid/dist/mermaid.min.js') });
    const diagrams = [...source.matchAll(/```mermaid[^\n]*\n([\s\S]*?)\n```/g)].map(match => match[1]);
    assert.equal(diagrams.length, 4);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const theme of ['default', 'dark']) {
        for (const [index, code] of diagrams.entries()) {
          await page.evaluate(async ({ code, index, theme }) => {
            const { mermaid } = window as unknown as { mermaid: typeof import('mermaid').default };
            mermaid.initialize({ startOnLoad: false, theme: theme as 'default' | 'dark' });
            document.body.innerHTML = '';
            const { svg } = await mermaid.render(`diagram-${index}`, code);
            document.body.innerHTML = svg;
          }, { code, index, theme });
          await expect(page.locator('svg')).toBeVisible();
        }
      }
    }
    assert.deepEqual(errors, []);
    console.log(`${examples.length} browser examples and ${diagrams.length} diagrams passed; screen reader evaluation remains manual`);
  } finally {
    await browser.close();
  }
}

const mode = process.argv[2];
if (mode === '--static') staticChecks();
else if (mode === '--exercises') exerciseChecks();
else if (mode === '--exercise') checkAttempt();
else if (mode === '--browser') await browserChecks();
else throw new Error('Choose --static, --exercises, --exercise ID [starter|solution|answer-path], or --browser');
