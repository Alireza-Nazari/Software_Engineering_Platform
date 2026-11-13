// Run from the repository root. --write-outputs refreshes MDX output fences from real runs.
// Native threads run in subprocesses with a deadline; browser-compatible code also runs in Pyodide.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { loadPyodide } from 'pyodide';

const lesson = dirname(fileURLToPath(import.meta.url));
const root = resolve(lesson, '../../../../..');
const index = resolve(lesson, 'index.mdx');
const read = (name: string) => readFileSync(resolve(lesson, name), 'utf8');
const normalize = (s: string) => s.replace(/\r\n/g, '\n').trimEnd();
const blocks = (s: string) => [...s.matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```/gm)];
const run = (command: string, args: string[]) => {
  const result = spawnSync(command, args, {
    cwd: root, encoding: 'utf8', timeout: 20_000, maxBuffer: 1024 * 1024,
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, `${command} failed:\n${result.stderr}\n${result.stdout}`);
  assert.equal(result.stderr, '', `Unexpected stderr: ${result.stderr}`);
  return result.stdout;
};
const python = (code: string) => run('python3', ['-B', '-c', code]);
console.log(`Native: ${python('import platform; print(platform.python_version())').trim()}`);

let mdx = read('index.mdx');
const fences = blocks(mdx);
const replacements: [RegExpMatchArray, string][] = [];
const runnable: { code: string; expected: string; title: string | undefined }[] = [];
for (let i = 0; i < fences.length; i++) {
  const block = fences[i];
  const [, lang, meta, code] = block;
  if (lang === 'python') {
    const actual = python(code);
    const title = /title="([^"]+)"/.exec(meta)?.[1];
    if (title && existsSync(resolve(lesson, title))) {
      assert.equal(normalize(read(title)), normalize(code), `${title} differs from the displayed code`);
    }
    const output = fences[i + 1];
    if (output?.[1] === 'output') {
      replacements.push([output, actual]);
      if (/\brun\b/.test(meta)) runnable.push({ code, expected: actual, title });
    }
    console.log(`PASS: Python block ${title}`);
  } else if (lang === 'bash') {
    // This lesson has exactly one local Python invocation per shell block.
    const args = code.trim().split(/\s+/);
    assert.equal(args.shift(), 'python3');
    assert.equal(args.length, 2);
    assert.equal(args[0], '-B');
    assert.equal(dirname(resolve(root, args[1])), lesson);
    const actual = run('python3', args);
    const output = fences[i + 1];
    assert.equal(output?.[1], 'output');
    replacements.push([output, actual]);
    console.log(`PASS: command ${code.trim()}`);
  }
}
for (const [block, actual] of replacements.reverse()) {
  if (process.argv.includes('--write-outputs')) {
    mdx = mdx.slice(0, block.index) + `\x60\x60\x60output\n${actual.trimEnd()}\n\x60\x60\x60` +
      mdx.slice(block.index + block[0].length);
  } else {
    assert.equal(normalize(actual), normalize(block[3]), 'Displayed output differs from execution');
  }
}
if (process.argv.includes('--write-outputs')) writeFileSync(index, mdx);

type Exercise = { id: string; prompt: string; answer?: string; tests?: string; solution?: string; starter?: string };
type Question = { id: string; code?: string; options: { text: string; correct?: boolean }[] };
const exercises: Exercise[] = parse(read('exercises.yaml')).exercises;
const quiz: Question[] = parse(read('quiz.yaml')).questions;
const testDriver = `
import json
job = json.loads(JOB)
namespace = {}
exec(compile(job['code'], 'solution.py', 'exec'), namespace)
exec(compile(job['tests'], 'tests.py', 'exec'), namespace)
results = []
for name, test in sorted(namespace.items()):
    if name.startswith('test_') and callable(test):
        try:
            test()
        except Exception as error:
            results.append({'name': name, 'passed': False, 'error': type(error).__name__})
        else:
            results.append({'name': name, 'passed': True})
print(json.dumps(results))
`;
const testCode = (code: string, tests: string) => `JOB = ${JSON.stringify(JSON.stringify({ code, tests }))}\n${testDriver}`;
const checkTests = (output: string, ex: Exercise, variant: string, runtime: string) => {
  const results: { name: string; passed: boolean; error?: string }[] = JSON.parse(output);
  assert.ok(results.length > 0);
  const failed = results.filter((r) => !r.passed);
  if (variant === 'solution') assert.deepEqual(failed, [], `${ex.id}: solution failed`);
  else assert.ok(failed.length > 0, `${ex.id}: starter incorrectly passes`);
  console.log(`PASS: ${runtime} ${ex.id} ${variant}: ${results.length - failed.length}/${results.length} tests pass`);
};
for (const ex of exercises) {
  for (const code of blocks(ex.prompt).filter((b) => b[1] === 'python')) {
    const output = python(code[3]);
    const shown = blocks(ex.answer ?? '').find((b) => b[1] === 'output');
    assert.ok(shown, `${ex.id}: missing output in answer`);
    assert.equal(normalize(output), normalize(shown[3]));
    console.log(`PASS: ${ex.id} predicted output`);
  }
  if (!ex.tests) continue;
  for (const variant of ['solution', 'starter'] as const) {
    assert.ok(ex[variant]);
    checkTests(python(testCode(ex[variant], ex.tests)), ex, variant, 'CPython');
  }
}
for (const q of quiz.filter((q) => q.code)) {
  const output = python(q.code!);
  assert.equal(normalize(output), q.options.find((option) => option.correct)?.text);
  console.log(`PASS: quiz ${q.id} predicted output`);
}
process.stdout.write(run('python3', ['-B', resolve(lesson, 'verify-native.py')]));

const stdout: string[] = [];
const pyodide = await loadPyodide({
  indexURL: resolve(root, 'node_modules/pyodide/'),
  stdout: (line) => stdout.push(line),
  stderr: (line) => { throw new Error(line); },
});
console.log(`Pyodide: ${pyodide.runPython('import platform; platform.python_version()')}`);
const runBrowserPython = (code: string) => {
  stdout.length = 0;
  const namespace = pyodide.runPython('dict()');
  try { pyodide.runPython(code, { globals: namespace }); }
  finally { namespace.destroy(); }
  return stdout.join('\n');
};
for (const cell of runnable) {
  assert.equal(normalize(runBrowserPython(cell.code)), normalize(cell.expected));
  console.log(`PASS: Pyodide cell ${cell.title}`);
}
for (const ex of exercises.filter((ex) => ex.tests)) {
  for (const variant of ['solution', 'starter'] as const) {
    checkTests(runBrowserPython(testCode(ex[variant]!, ex.tests!)), ex, variant, 'Pyodide');
  }
}
console.log('PASS: all displayed Python blocks, shell commands, exercise tests, and predicted outputs');
