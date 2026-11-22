/**
 * Run from the repository root with its existing Node/Playwright dependencies.
 * --syntax-only checks syntax and types without launching a browser or writing files.
 * --example NAME prints that example's real browser output.
 * --assessments checks solutions, rejects starters, and verifies predicted outputs.
 * --jsdom PATH uses an explicitly supplied jsdom lib/api.js instead of Chromium.
 * This optional mode checks DOM behavior, not browser layout, paint, or focus.
 * No arguments runs all examples, stepper programs, and assessments.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Script } from 'node:vm';
import { parse } from 'yaml';
import { chromium } from 'playwright';
import ts from 'typescript';

type Example = { lang: string; id: string; code: string; expected?: string; highlight?: number };
type Exercise = {
  id: string; kind: string; prompt: string; answer?: string;
  tests?: string; solution?: string; starter?: string;
};
type Question = {
  id: string; type: string; code?: string;
  options?: { correct?: boolean; text: string }[];
};
type RunResult = { output: string; error?: string };
const here = new URL('.', import.meta.url);
const read = (name: string): string => readFileSync(new URL(name, here), 'utf8');
const mdx = read('index.mdx');
// The content linter validates these YAML shapes before browser verification.
const exercises: Exercise[] = parse(read('exercises.yaml')).exercises;
const questions: Question[] = parse(read('quiz.yaml')).questions;
const examples: Example[] = [];
const traces: Example[] = [];
const fence = /```(html|javascript)([^\n]*)\n([\s\S]*?)\n```/g;
for (const match of mdx.matchAll(fence)) {
  const id = match[2].match(/example="([^"]+)"/)?.[1];
  const expected = mdx.slice(match.index! + match[0].length)
    .match(/^\s*```output\n([\s\S]*?)\n```/)?.[1];
  if (id && expected === undefined && !mdx.slice(match.index! + match[0].length)
    .match(/^\s*\{\/\* <!-- RUN-OUTSIDE:/)) {
    throw new Error(`Missing output for ${id}`);
  }
  const highlight = Number(match[2].match(/\{(\d+)\}/)?.[1]);
  const item = { lang: match[1], id: id ?? `step-${traces.length + 1}`, code: match[3], expected, highlight };
  (id ? examples : traces).push(item);
}
if (new Set(examples.map(item => item.id)).size !== examples.length) {
  throw new Error('Example IDs must be unique');
}
const readings: Example[] = exercises.filter(ex => ex.kind === 'code-reading').map(ex => ({
  lang: 'javascript', id: ex.id,
  code: required(ex.prompt.match(/```javascript\n([\s\S]*?)\n```/)?.[1], ex.id),
  expected: required(ex.answer?.match(/```text\n([\s\S]*?)\n```/)?.[1], `${ex.id} answer`),
}));

function required(value: string | undefined, label: string): string {
  if (value === undefined || value.length === 0) throw new Error(`Missing ${label}`);
  return value;
}

const typedSources = new Map<string, string>();
let parsed = 0;
function compile(code: string, name: string, checkTypes = true): void {
  new Script(`(() => {\n${code}\n})()`, { filename: name });
  parsed++;
  if (checkTypes) typedSources.set(`/virtual-dom-lesson/${name}.js`, `export {};\n${code}`);
}
for (const example of [...examples, ...traces]) {
  const scripts = example.lang === 'html'
    ? Array.from(example.code.matchAll(/<script>([\s\S]*?)<\/script>/g), match => match[1])
    : [example.code];
  if (!scripts.length) throw new Error(`No scripts in ${example.id}`);
  scripts.forEach((code, index) => compile(code, `${example.id}-${index}`));
}
for (const ex of exercises.filter(ex => ex.tests)) {
  for (const variant of ['solution', 'starter'] as const) {
    const source = required(ex[variant], `${ex.id}/${variant}`);
    compile(`${source}\n${ex.tests}`, `${ex.id}/${variant}-with-tests`, false);
    // Keep the deliberately wrong starter out of the type-checking gate.
    if (variant === 'solution') {
      typedSources.set(`/virtual-dom-lesson/${ex.id}.js`, `export {};\n${source}`);
    }
  }
  const visibleTests = ex.prompt.match(/```javascript\n([\s\S]*?)\n```/)?.[1];
  if (visibleTests?.trim() !== ex.tests?.trim()) throw new Error(`Displayed tests differ: ${ex.id}`);
}
for (const item of [...readings, ...questions.filter(q => q.code)]) {
  compile(required(item.code, `${item.id} code`), item.id);
}
console.log(`Syntax: ${parsed} snippets parsed`);

// Virtual source files let the installed compiler check DOM types without generated files.
const options: ts.CompilerOptions = {
  allowJs: true, checkJs: true, strict: true, noEmit: true, skipLibCheck: true,
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
  lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: [],
};
const host = ts.createCompilerHost(options);
const originalGetSourceFile = host.getSourceFile.bind(host);
host.getSourceFile = (fileName, languageVersion, onError, shouldCreateNewSourceFile) => {
  const source = typedSources.get(fileName);
  return source === undefined
    ? originalGetSourceFile(fileName, languageVersion, onError, shouldCreateNewSourceFile)
    : ts.createSourceFile(fileName, source, languageVersion, true, ts.ScriptKind.JS);
};
const program = ts.createProgram([...typedSources.keys()], options, host);
const diagnostics = ts.getPreEmitDiagnostics(program);
if (diagnostics.length) {
  throw new Error(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
    getCanonicalFileName: file => file, getCurrentDirectory: () => process.cwd(), getNewLine: () => '\n',
  }));
}
console.log(`Types: ${typedSources.size} programs checked with TypeScript ${ts.version}`);

const args = process.argv.slice(2);
let jsdomPath: string | undefined;
if (args[0] === '--jsdom') {
  args.shift();
  jsdomPath = required(args.shift(), 'jsdom lib/api.js path');
}
if (args.length === 1 && args[0] === '--syntax-only') process.exit(0);
const selectedId = args[0] === '--example' ? args[1] : undefined;
if (args.length && !(args[0] === '--assessments' && args.length === 1) && !(selectedId && args.length === 2)) {
  throw new Error('Usage: node verify-dom.ts [--jsdom PATH] [--syntax-only | --example NAME | --assessments]');
}
if (selectedId && !examples.some(ex => ex.id === selectedId)) throw new Error(`Unknown example ${selectedId}`);

const emulatorURL = jsdomPath ? pathToFileURL(resolve(jsdomPath)) : undefined;
const emulator = emulatorURL ? await import(emulatorURL.href) : undefined;
const browser = emulator ? undefined : await chromium.launch({ headless: true });
if (emulatorURL) {
  const version = JSON.parse(readFileSync(new URL('../package.json', emulatorURL), 'utf8')).version;
  console.log(`DOM emulator: jsdom ${version}; Node ${process.version} (no browser rendering)`);
} else {
  console.log(`Browser: Chromium ${browser!.version()}; Node ${process.version}`);
}

async function run(code: string, lang = 'javascript'): Promise<RunResult> {
  if (emulator) {
    const logs: string[] = [];
    const errors: string[] = [];
    const virtualConsole = new emulator.VirtualConsole();
    virtualConsole.on('log', (...values: unknown[]) => logs.push(values.map(String).join(' ')));
    virtualConsole.on('jsdomError', (error: Error) => errors.push(error.message));
    // Only this lesson's local, reviewed HTML is evaluated. No resources are fetched.
    const dom = new emulator.JSDOM(lang === 'html' ? code : '<!doctype html><body></body>', {
      runScripts: lang === 'html' ? 'dangerously' : 'outside-only', virtualConsole,
    });
    try {
      if (lang !== 'html') {
        try { dom.window.eval(`(() => {\n${code}\n})()`); }
        catch (caught) {
          const error = caught as { name?: string; message?: string };
          errors.push(`${error.name ?? 'Error'}: ${error.message ?? String(caught)}`);
        }
      }
      return { output: logs.join('\n'), error: errors.length ? errors.join('\n') : undefined };
    } finally { dom.window.close(); }
  }
  const page = await browser!.newPage();
  const logs: string[] = [];
  const errors: string[] = [];
  page.on('console', message => { if (message.type() === 'log') logs.push(message.text()); });
  page.on('pageerror', error => errors.push(error.message));
  try {
    let error: string | undefined;
    if (lang === 'html') {
      await page.setContent(code);
      error = errors.length ? errors.join('\n') : undefined;
    } else {
      // Catch only program errors in the page. Browser/transport errors still reject run().
      error = await page.evaluate(source => {
        try { new Function(source)(); return undefined; }
        catch (caught) { return caught instanceof Error ? `${caught.name}: ${caught.message}` : String(caught); }
      }, code);
    }
    return { output: logs.join('\n'), error };
  } finally {
    await page.close();
  }
}

async function check(item: Example): Promise<string> {
  const actual = await run(item.code, item.lang);
  if (actual.error) throw new Error(`${item.id}: ${actual.error}`);
  if (item.expected !== undefined && actual.output !== item.expected.trimEnd()) {
    throw new Error(`${item.id}: expected ${JSON.stringify(item.expected)}, got ${JSON.stringify(actual.output)}`);
  }
  return actual.output;
}

try {
  if (args[0] !== '--assessments') {
    for (const example of examples.filter(ex => !selectedId || ex.id === selectedId)) {
      console.log(`\n[example ${example.id}]\n${await check(example)}`);
    }
    if (!selectedId) {
      const states = ['true false 0 ', 'true false 0 Read docs',
        'false true 1 Read docs', 'true false 0 Read docs'];
      if (traces.length !== states.length) throw new Error('Update the stepper state checks');
      for (const [index, trace] of traces.entries()) {
        await check({ ...trace, expected: '' });
        if (!trace.highlight) throw new Error(`Missing highlight in ${trace.id}`);
        // Stop after the highlighted statement and observe the state drawn in its figure.
        const prefix = trace.code.split('\n').slice(0, trace.highlight).join('\n');
        await check({
          id: `${trace.id}-state`, lang: 'javascript', expected: states[index],
          code: `${prefix}\nconsole.log([row.parentNode === null, row.isConnected, list.children.length, row.textContent].join(' ').trimEnd());\n})();`,
        });
      }
      console.log(`Stepper: ${traces.length} complete programs and highlighted states verified`);
    }
  }
  if (!selectedId) {
    for (const ex of exercises.filter(ex => ex.tests)) {
      const output = await check({ id: ex.id, lang: 'javascript', code: `${ex.solution}\n${ex.tests}` });
      console.log(`\n[solution ${ex.id}]\n${output}`);
      const starter = await run(`${ex.starter}\n${ex.tests}`);
      if (!starter.error?.startsWith('Error: Assertion failed: ')) {
        throw new Error(`Starter must fail an assertion: ${ex.id}; got ${starter.error ?? 'success'}`);
      }
      console.log(`[starter ${ex.id}] rejected: ${starter.error}`);
    }
    const predicted: Example[] = questions.filter(q => q.type === 'output').map(q => ({
      id: q.id, lang: 'javascript', code: required(q.code, `${q.id} code`),
      expected: required(q.options?.find(option => option.correct)?.text, `${q.id} answer`),
    }));
    for (const item of [...readings, ...predicted]) {
      await check(item);
      console.log(`[predicted output ${item.id}] verified`);
    }
    await check({ id: 'analyze-live-removal', lang: 'javascript', expected: 'B', code: `
      const list = document.createElement('ul');
      for (const title of ['A', 'B', 'C']) {
        const row = document.createElement('li');
        row.textContent = title;
        list.append(row);
      }
      for (let i = 0; i < list.children.length; i++) list.children[i].remove();
      console.log(list.textContent);
    ` });
    console.log('[conceptual trace analyze-live-removal] verified');
  }
} finally {
  await browser?.close();
}
