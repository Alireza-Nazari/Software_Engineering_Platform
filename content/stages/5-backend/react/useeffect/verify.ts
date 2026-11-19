// Run from the repository root with Node 26.8.1. Installation is documented in index.mdx.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { transform } from 'sucrase';
import { act, createElement, StrictMode, useEffect, type ComponentType } from 'react';
import ts from 'typescript';

const here = new URL('.', import.meta.url);
const read = (name: string): string => readFileSync(new URL(name, here), 'utf8');
const require = createRequire(import.meta.url);
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const exercises = parse(read('exercises.yaml')).exercises as Exercise[];
type Exercise = { id: string; lang?: string; starter?: string; solution?: string; tests?: string };
const questions = parse(read('quiz.yaml')).questions as {
  id: string; type: string; code?: string; options?: { correct?: boolean; text: string }[];
}[];

async function testAnswer(code: string, tests: string): Promise<string[]> {
  const names = Array.from(tests.matchAll(/(?:async\s+)?function\s+(test_\w+)\s*\(/g), match => match[1]);
  assert.ok(names.length > 0, 'No exercise tests discovered');
  const calls = names.map(name => `try { await ${name}(); } catch (error) { failures.push(${JSON.stringify(name)} + ': ' + error.message); }`).join('\n');
  const js = transform(`${code}\n${tests}\nconst failures = [];\n${calls}\nreturn failures;`, { transforms: ['typescript'] }).code;
  return await new AsyncFunction(js)();
}

if (process.argv[2] === '--help') {
  console.log('Usage: node content/stages/5-backend/react/useeffect/verify.ts [--answer EXERCISE_ID PATH_TO_ANSWER.ts]');
  process.exit(0);
}
if (process.argv[2] === '--answer') {
  const exercise = exercises.find(ex => ex.id === process.argv[3]);
  assert.ok(exercise?.tests, 'Choose own-listener or obsolete-response');
  assert.ok(process.argv[4], 'Provide a path to your TypeScript answer');
  const failures = await testAnswer(readFileSync(process.argv[4], 'utf8'), exercise.tests);
  assert.deepEqual(failures, [], 'Your answer failed behavioral tests');
  console.log(`${exercise.id}: all tests passed`);
  process.exit(0);
}

const verificationPackages = ['happy-dom', 'eslint', 'eslint-plugin-react-hooks', '@typescript-eslint/parser'];
const missing = verificationPackages.filter(name => !existsSync(new URL(`.verification/node_modules/${name}/package.json`, here)));
if (missing.length) {
  console.error(`Missing lesson verification dependencies: ${missing.join(', ')}`);
  console.error('From the repository root, run:');
  console.error('npm install --prefix content/stages/5-backend/react/useeffect/.verification --cache content/stages/5-backend/react/useeffect/.verification/npm-cache --ignore-scripts --no-audit --no-fund --no-package-lock happy-dom@20.8.4 eslint@10.15.0 eslint-plugin-react-hooks@7.1.1 @typescript-eslint/parser@8.73.0');
  process.exit(1);
}

for (const exercise of exercises.filter(ex => ex.tests)) {
  assert.deepEqual(await testAnswer(exercise.solution!, exercise.tests!), [], `${exercise.id}: solution`);
  const failures = await testAnswer(exercise.starter!, exercise.tests!);
  assert.ok(failures.length > 0, `${exercise.id}: starter must fail`);
  const count = Array.from(exercise.tests!.matchAll(/function\s+test_\w+\s*\(/g)).length;
  console.log(`${exercise.id}: solution passes ${count}/${count}; starter fails ${failures.length}/${count}`);
  for (const failure of failures) console.log(`  ${failure}`);
}

const fences = Array.from(read('index.mdx').matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```\s*$/gm), match => ({
  lang: match[1], meta: match[2], code: match[3].trimEnd(),
}));
function output(title: string): string {
  const fence = fences.find(f => f.meta.includes(`title="${title}"`));
  assert.ok(fence, `Missing output: ${title}`);
  return fence.code;
}
async function runPlain(code: string): Promise<string> {
  const lines: string[] = [];
  const js = transform(code, { transforms: ['typescript'] }).code;
  await new AsyncFunction('console', js)({ log: (...args: unknown[]) => lines.push(args.join(' ')) });
  return lines.join('\n');
}
for (let i = 0; i < fences.length; i++) {
  if (fences[i].lang === 'ts' && /\brun\b/.test(fences[i].meta)) {
    assert.equal(fences[i + 1]?.lang, 'output');
    assert.equal(await runPlain(fences[i].code), fences[i + 1].code);
  }
}
for (const question of questions) {
  if (question.type === 'output') {
    assert.equal(await runPlain(question.code!), question.options!.find(option => option.correct)!.text);
  }
}
console.log('Standalone cell and quiz outputs match');

const lesson = read('index.mdx');
const figures = Array.from(lesson.matchAll(/<Figure\b[\s\S]*?<\/Figure>/g), match => match[0]);
assert.equal(figures.length, 7);
for (const figure of figures) {
  const guide = figure.match(/<Fragment slot="guide">([\s\S]*?)<\/Fragment>/)?.[1];
  assert.ok(guide, 'Every figure needs a reading guide');
  for (const label of ['Components', 'How information moves', 'What each step means', 'Why it is drawn this way', 'Simplification']) {
    assert.ok(guide.includes(`**${label}.**`), `Missing figure guide section: ${label}`);
  }
}
assert.equal(figures.filter(figure => figure.includes('```mermaid')).length, 3);
const steps = Array.from(lesson.matchAll(/<Step title="[^"]+">([\s\S]*?)<\/Step>/g), match => match[1]);
assert.equal(steps.length, 4);
const subscriptionCode = output('Subscription.tsx');
for (const step of steps) {
  assert.match(step, /\*\*Predict before pressing Next\./);
  const excerpt = step.match(/```tsx \{([\d,]+)\} title="Subscription.tsx \(lifecycle excerpt\)"\n([\s\S]*?)\n```/);
  assert.ok(excerpt, 'Each step needs highlighted Subscription.tsx code');
  assert.ok(subscriptionCode.startsWith(excerpt[2]), 'Stepper code must match the executed example');
}
assert.match(steps[2], /label: 'Current render'/);
assert.match(lesson, /^> Each setup rents/m);
const exerciseData = parse(read('exercises.yaml')).exercises;
assert.equal(exerciseData.find((ex: { id: string }) => ex.id === 'place-the-work').bloom, 'understand');
assert.equal(exerciseData.find((ex: { id: string }) => ex.id === 'dependency-review').bloom, 'evaluate');
console.log('Seven complete figure guides, four highlighted prediction steps, mental model, and exercise levels checked');

// Run the exact flat config learners copy, with all four complete components.
const toolingDirectory = new URL('.verification/tooling/', here);
const sourceDirectory = new URL('src/', toolingDirectory);
mkdirSync(sourceDirectory, { recursive: true });
writeFileSync(new URL('package.json', toolingDirectory), '{"private":true,"type":"module"}\n');
writeFileSync(new URL('eslint.config.js', toolingDirectory), output('eslint.config.js'));
const reactExamples = fences.filter(f => f.lang === 'tsx' && /title="[^"()]+\.tsx"/.test(f.meta));
assert.equal(reactExamples.length, 4);
for (const example of reactExamples) {
  const title = example.meta.match(/title="([^"]+)"/)![1];
  writeFileSync(new URL(title, sourceDirectory), example.code);
}
const eslintCommand = spawnSync(process.execPath, [fileURLToPath(new URL('.verification/node_modules/eslint/bin/eslint.js', here)), 'src'], {
  cwd: fileURLToPath(toolingDirectory), encoding: 'utf8',
});
assert.equal(eslintCommand.status, 0, eslintCommand.stderr + eslintCommand.stdout);
assert.equal(eslintCommand.stdout.trim(), '', 'The complete components must have no lint warnings');
const { ESLint } = await import(new URL('.verification/node_modules/eslint/lib/api.js', here).href);
const { default: reactHooks } = await import(new URL('.verification/node_modules/eslint-plugin-react-hooks/index.js', here).href);
assert.equal(reactHooks.configs.flat.recommended.plugins['react-hooks'], reactHooks);
assert.deepEqual(reactHooks.configs.flat.recommended.rules, reactHooks.configs.recommended.rules);
const eslint = new ESLint({ cwd: fileURLToPath(toolingDirectory) });
const [loadingRegression] = await eslint.lintText(output('Project.tsx').replace(
  'let active = true;', 'let active = true;\n    setResult({ id: projectId, status: "loading", name: "" });',
), { filePath: fileURLToPath(new URL('Project.tsx', sourceDirectory)) });
assert.ok(loadingRegression.messages.some((message: { ruleId: string }) => message.ruleId === 'react-hooks/set-state-in-effect'));
const [missingDependency] = await eslint.lintText(subscriptionCode.replace('[topic]', '[]'), {
  filePath: fileURLToPath(new URL('Subscription.tsx', sourceDirectory)),
});
assert.ok(missingDependency.messages.some((message: { ruleId: string }) => message.ruleId === 'react-hooks/exhaustive-deps'));
console.log('Learner ESLint config: four components clean; loading-update and missing-dependency regressions detected');

// Sucrase executes code but does not type-check it. Check each snippet as its own module.
const typecheckDirectory = new URL('.verification/typecheck/', here);
mkdirSync(typecheckDirectory, { recursive: true });
const snippets = fences.filter(f => f.lang === 'ts' || f.lang === 'tsx').map((f, i) => ({
  name: `example-${i}.${f.lang}`, code: f.code,
}));
for (const exercise of exercises.filter(ex => ex.tests)) {
  for (const variant of ['starter', 'solution'] as const) {
    snippets.push({ name: `${exercise.id}-${variant}.ts`, code: `${exercise[variant]}\n${exercise.tests}` });
  }
}
for (const question of questions.filter(q => q.type === 'output')) {
  snippets.push({ name: `quiz-${question.id}.ts`, code: question.code! });
}
const files = snippets.map(snippet => {
  const path = fileURLToPath(new URL(snippet.name, typecheckDirectory));
  writeFileSync(path, `${snippet.code}\nexport {};\n`);
  return path;
});
const program = ts.createProgram(files, {
  strict: true, noEmit: true, skipLibCheck: true,
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.ReactJSX,
});
const diagnostics = ts.getPreEmitDiagnostics(program);
assert.equal(diagnostics.length, 0, ts.formatDiagnostics(diagnostics, {
  getCanonicalFileName: file => file,
  getCurrentDirectory: () => process.cwd(), getNewLine: () => '\n',
}));
console.log(`Strict TypeScript: ${files.length} snippets, zero diagnostics`);

const { compile } = await import('@mdx-js/mdx');
const { default: matter } = await import('gray-matter');
const { remarkLessonTemplate } = await import('../../../../../src/lib/markdown/remark-lesson-template.mjs');
const { remarkRunnableCells } = await import('../../../../../src/lib/markdown/remark-runnable-cells.mjs');
const { remarkMermaid } = await import('../../../../../src/lib/markdown/remark-mermaid.mjs');
const mdx = await compile({ value: matter(read('index.mdx')).content, path: fileURLToPath(new URL('index.mdx', here)) }, {
  remarkPlugins: [remarkRunnableCells, remarkMermaid, remarkLessonTemplate],
});
assert.match(String(mdx), /Objectives/);
assert.match(String(mdx), /RunnableCell/);
console.log('MDX compiles with lesson, runnable-cell, and diagram plugins');

const { Window } = await import(new URL('.verification/node_modules/happy-dom/lib/index.js', here).href);
const testWindow = new Window();
const { codeToHtml } = await import('shiki');
const { shikiCodeChrome } = await import('../../../../../src/lib/markdown/shiki-code-chrome.mjs');
for (const excerpt of fences.filter(f => f.meta.includes('Subscription.tsx (lifecycle excerpt)'))) {
  const html = await codeToHtml(excerpt.code, {
    lang: 'tsx', themes: { light: 'github-light-default', dark: 'github-dark-default' }, defaultColor: false,
    meta: { __raw: excerpt.meta }, transformers: [shikiCodeChrome()],
  });
  const rendered = testWindow.document.createElement('div');
  rendered.innerHTML = html;
  const expectedLines = excerpt.meta.match(/\{([\d,]+)\}/)![1].split(',').map(Number);
  const highlightedLines = Array.from(rendered.querySelectorAll('.line'))
    .flatMap((line, index) => line.classList.contains('highlighted') ? [index + 1] : []);
  assert.deepEqual(highlightedLines, expectedLines, 'Stepper highlights must survive real code rendering');
  assert.equal(rendered.querySelector('.code-title')?.textContent, 'Subscription.tsx (lifecycle excerpt)');
}
console.log('All four Stepper excerpts render the intended line highlights with the repository Shiki transformer');
Object.assign(globalThis, {
  window: testWindow,
  document: testWindow.document,
  HTMLElement: testWindow.HTMLElement,
  Node: testWindow.Node,
  IS_REACT_ACT_ENVIRONMENT: true,
});
const { createRoot } = await import('react-dom/client');
type Timers = { setInterval: (callback: () => void, ms?: number) => number; clearInterval: (id: number) => void };
const executedComponents = new Set<string>();
function component(title: string, lines: string[], timers?: Timers, edit?: (code: string) => string): ComponentType {
  const fence = fences.find(f => f.lang === 'tsx' && f.meta.includes(`title="${title}"`));
  assert.ok(fence, `Missing React example: ${title}`);
  executedComponents.add(title);
  const js = transform(edit ? edit(fence.code) : fence.code, { transforms: ['typescript', 'jsx', 'imports'], jsxRuntime: 'automatic', production: true }).code;
  const module = { exports: {} as { default: ComponentType } };
  new Function('require', 'module', 'exports', 'console', 'setInterval', 'clearInterval', js)(
    require, module, module.exports,
    { log: (...args: unknown[]) => lines.push(args.join(' ')) },
    timers?.setInterval ?? globalThis.setInterval,
    timers?.clearInterval ?? globalThis.clearInterval,
  );
  return module.exports.default;
}
async function mount(App: ComponentType, strict = false) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(strict ? createElement(StrictMode, {}, createElement(App)) : createElement(App)));
  return {
    container,
    async rerender() {
      await act(async () => root.render(strict ? createElement(StrictMode, {}, createElement(App)) : createElement(App)));
    },
    async click(label: string) {
      const button = Array.from(container.querySelectorAll('button')).find(button => button.textContent === label);
      assert.ok(button, `Missing button ${label}`);
      await act(async () => button.click());
    },
    async close() {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}
function compare(title: string, lines: string[]) {
  assert.equal(lines.join('\n'), output(title), title);
  console.log(`${title}: matches`);
  console.log(lines.join('\n'));
}

try {
  const shouldRunEffect = new Function(transform(`${output('React 19.3 dependency check (pseudocode)')}\nreturn shouldRunEffect;`, { transforms: ['typescript'] }).code)();
  const shared = {};
  const dependencyCases: { name: string; before: unknown[] | null; after: unknown[] | null; reruns: boolean }[] = [
    { name: 'omitted', before: null, after: null, reruns: true },
    { name: 'empty', before: [], after: [], reruns: false },
    { name: 'equal strings', before: ['news'], after: ['news'], reruns: false },
    { name: 'changed strings', before: ['news'], after: ['alerts'], reruns: true },
    { name: 'second entry changed', before: ['news', 1], after: ['news', 2], reruns: true },
    { name: 'same object', before: [shared], after: [shared], reruns: false },
    { name: 'new object', before: [{}], after: [{}], reruns: true },
    { name: 'NaN', before: [NaN], after: [NaN], reruns: false },
    { name: 'signed zero', before: [0], after: [-0], reruns: true },
  ];
  for (const test of dependencyCases) {
    assert.equal(shouldRunEffect(null, test.before, true), true, `${test.name}: mount`);
    assert.equal(shouldRunEffect(test.before, test.after, false), test.reruns, test.name);
    let setups = 0;
    let cleanups = 0;
    function Probe({ deps }: { deps: unknown[] | null }) {
      useEffect(() => { setups++; return () => { cleanups++; }; }, deps ?? undefined);
      return null;
    }
    const container = document.createElement('div');
    const root = createRoot(container);
    await act(async () => root.render(createElement(Probe, { deps: test.before })));
    assert.equal(setups, 1);
    await act(async () => root.render(createElement(Probe, { deps: test.after })));
    assert.equal(setups, test.reruns ? 2 : 1, test.name);
    assert.equal(cleanups, test.reruns ? 1 : 0, test.name);
    await act(async () => root.unmount());
    assert.equal(cleanups, setups, `${test.name}: unmount`);
  }
  assert.throws(() => shouldRunEffect([], ['news'], false), /Keep dependency length fixed/);
  console.log('React 19.3 dependency pseudocode agrees with React DOM in nine cases; cleanup balances setup');

  const titleApp = await mount(component('App.tsx', []));
  const titleLines = [`title: ${document.title}`];
  await titleApp.click('Draft');
  titleLines.push(`title: ${document.title}`);
  await titleApp.close();
  compare('Title verification output', titleLines);

  const subscriptionLines: string[] = [];
  const subscription = await mount(component('Subscription.tsx', subscriptionLines));
  await subscription.click('News');
  // A same-state click can be skipped by React. Also commit a real parent rerender.
  await subscription.rerender();
  await subscription.click('Alerts');
  await subscription.click('Toggle panel');
  await subscription.close();
  compare('Subscription verification output', subscriptionLines);

  const strictLines: string[] = [];
  const strict = await mount(component('Subscription.tsx', strictLines), true);
  await strict.close();
  compare('Strict Mode verification output', strictLines);

  const remountLines: string[] = [];
  const remount = await mount(component('Subscription.tsx', remountLines));
  await remount.click('Toggle panel');
  await remount.click('Toggle panel');
  await remount.close();
  assert.deepEqual(remountLines, ['start news', 'stop news', 'start news', 'stop news']);

  const brokenLines: string[] = [];
  const broken = await mount(component('Subscription.tsx', brokenLines, undefined,
    code => code.replace('return subscribe(topic);', 'subscribe(topic);')));
  await broken.click('News');
  await broken.click('Alerts');
  await broken.click('Toggle panel');
  await broken.close();
  assert.deepEqual(brokenLines, ['start news', 'start alerts']);
  console.log('Subscription remount and missing-cleanup demonstration pass');

  const callbacks = new Map<number, () => void>();
  let nextId = 0;
  const timerApp = await mount(component('Counter.tsx', [], {
    setInterval(callback) { callbacks.set(++nextId, callback); return nextId; },
    clearInterval(id) { callbacks.delete(id); },
  }));
  const timerLines = [`count: ${timerApp.container.textContent}`];
  for (let tick = 0; tick < 3; tick++) {
    assert.equal(callbacks.size, 1);
    await act(async () => { for (const callback of Array.from(callbacks.values())) callback(); });
    timerLines.push(`count: ${timerApp.container.textContent}`);
  }
  await timerApp.close();
  timerLines.push(`active timers after unmount: ${callbacks.size}`);
  compare('Timer verification output', timerLines);

  const stale = await mount(component('Counter.tsx', [], {
    setInterval(callback) { callbacks.set(++nextId, callback); return nextId; },
    clearInterval(id) { callbacks.delete(id); },
  }, code => code.replace('setCount(current => current + 1)', 'setCount(count + 1)')));
  for (let tick = 0; tick < 3; tick++) {
    await act(async () => { for (const callback of Array.from(callbacks.values())) callback(); });
    assert.equal(stale.container.textContent, '1');
  }
  await stale.close();
  assert.equal(callbacks.size, 0);
  console.log('Stale-count demonstration stays at 1 after three ticks');

  const project = await mount(component('Project.tsx', []));
  const projectLines = [project.container.querySelector('p')!.textContent!];
  for (const label of ['Select beta', 'Finish beta', 'Finish alpha']) {
    await project.click(label);
    projectLines.push(project.container.querySelector('p')!.textContent!);
  }
  compare('Request race verification output', projectLines);
  await project.close();

  const loadedSwitch = await mount(component('Project.tsx', []));
  await loadedSwitch.click('Finish alpha');
  assert.equal(loadedSwitch.container.querySelector('p')?.textContent, 'ALPHA');
  await loadedSwitch.click('Select beta');
  assert.equal(loadedSwitch.container.querySelector('p')?.textContent, 'Loading beta');
  await loadedSwitch.click('Finish beta');
  assert.equal(loadedSwitch.container.querySelector('p')?.textContent, 'BETA');
  await loadedSwitch.close();
  console.log('Switching from a loaded project shows Loading for the new project without a synchronous state update');

  const failure = await mount(component('Project.tsx', []));
  await failure.click('Select beta');
  await failure.click('Fail beta');
  assert.equal(failure.container.querySelector('[role="alert"]')?.textContent, 'Could not load beta');
  await failure.click('Finish alpha');
  assert.equal(failure.container.querySelector('[role="alert"]')?.textContent, 'Could not load beta');
  await failure.close();
  console.log('Current error and obsolete success handling pass');

  const oldFailure = await mount(component('Project.tsx', []));
  await oldFailure.click('Select beta');
  await oldFailure.click('Finish beta');
  await oldFailure.click('Fail alpha');
  assert.equal(oldFailure.container.querySelector('p')?.textContent, 'BETA');
  assert.equal(oldFailure.container.querySelector('[role="alert"]'), null);
  await oldFailure.close();
  console.log('Obsolete error cannot replace current success');

  // A repeated setup must leave the current read usable and old callbacks harmless.
  const strictProject = await mount(component('Project.tsx', []), true);
  await strictProject.click('Select beta');
  await strictProject.click('Finish alpha');
  assert.equal(strictProject.container.querySelector('p')?.textContent, 'Loading beta');
  await strictProject.click('Finish beta');
  assert.equal(strictProject.container.querySelector('p')?.textContent, 'BETA');
  await strictProject.close();
  console.log('Strict Mode request replay passes');

  const { default: mermaid } = await import('mermaid');
  const diagrams = fences.filter(f => f.lang === 'mermaid');
  for (const diagram of diagrams) await mermaid.parse(diagram.code);
  assert.equal(executedComponents.size, reactExamples.length, 'Unexecuted React example');
  console.log(`${diagrams.length} Mermaid diagrams parse; all four React examples executed`);
} finally {
  await testWindow.happyDOM.close();
}
console.log(`Verified ${fileURLToPath(here)}`);
