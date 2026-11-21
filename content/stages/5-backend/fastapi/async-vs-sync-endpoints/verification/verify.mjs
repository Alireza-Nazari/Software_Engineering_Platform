// From the repository root, with the lab environment activated:
// node content/stages/5-backend/fastapi/async-vs-sync-endpoints/verification/verify.mjs
// Uses PYTHON (default python3); writes temporary files outside the repository.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import { loadPyodide } from 'pyodide';

const lesson = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(lesson, '../../../../..');
const temporary = mkdtempSync(join(tmpdir(), 'verify-async-'));
const python = process.env.PYTHON ?? 'python3';
const mdx = readFileSync(join(lesson, 'index.mdx'), 'utf8');
const fences = [...mdx.matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```/gm)];
const normalize = (s) => s.trimEnd().replace(/[ \t]+$/gm, '');
const report = { python: '', blocks: [], exercises: [], quiz: [], checks: [] };

function run(args, options = {}) {
  const result = spawnSync(python, args, {
    encoding: 'utf8', cwd: temporary, timeout: 30000,
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1',
      PYTHONPATH: lesson, MYPYPATH: lesson }, ...options,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return result.stdout;
}

try {
  report.python = run(['-c', 'import platform; print(platform.python_version())']).trim();
  const typedFiles = [];
  for (let i = 0; i < fences.length; i++) {
    const [, language, meta, code] = fences[i];
    if (language !== 'python') continue;
    const title = /title="([^"]+)"/.exec(meta)?.[1];
    if (title?.endsWith('.py')) {
      assert.equal(code, readFileSync(join(lesson, title), 'utf8'), `${title}: snippet/file drift`);
    }
    if (title === 'Gated regression core') {
      const full = readFileSync(join(lesson, 'verify_behavior.py'), 'utf8');
      const core = full.slice(full.indexOf('import asyncio'), full.indexOf('\n    def failed_quote'));
      assert.equal(code.split('\nif __name__')[0].trimEnd(), core.trimEnd(), 'Regression excerpt drift');
    }
    const path = join(temporary, `cell_${i}.py`);
    writeFileSync(path, code);
    typedFiles.push(path);
    const stdout = run(['-B', path]);
    const expected = title === 'coroutine_trace.py'
      ? 'work:start\nping\nwork:end book\n'
      : fences[i + 1]?.[3];
    assert.equal(normalize(stdout), normalize(expected), title);
    report.blocks.push({ title, stdout, passed: true });
  }

  const exercises = yaml.load(readFileSync(join(lesson, 'exercises.yaml'), 'utf8')).exercises;
  const quiz = yaml.load(readFileSync(join(lesson, 'quiz.yaml'), 'utf8')).questions;
  const harness = readFileSync(join(root, 'src/lib/runners/harness.py'), 'utf8');
  writeFileSync(join(temporary, 'harness.py'), harness);
  const browserStdout = [];
  const py = await loadPyodide({ stdout: (line) => browserStdout.push(line) });
  await py.runPythonAsync(harness);
  for (const exercise of exercises.filter((e) => e.tests)) {
    const typed = join(temporary, `${exercise.id.replaceAll('-', '_')}.py`);
    writeFileSync(typed, exercise.solution);
    typedFiles.push(typed);
    for (const variant of ['solution', 'starter']) {
      const request = { files: { 'main.py': exercise[variant] }, entry: 'main.py',
        mode: 'test', tests: exercise.tests, workdir: join(temporary, 'exercise') };
      const driver = 'import harness, json, sys; print(json.dumps(harness.run(json.load(sys.stdin))))';
      const native = JSON.parse(run(['-B', '-c', driver], { input: JSON.stringify(request) }));
      py.globals.set('request_json', JSON.stringify({ ...request, workdir: '/exercise' }));
      const browser = JSON.parse(await py.runPythonAsync('import json\njson.dumps(run(json.loads(request_json)))'));
      for (const [runtime, result] of [['CPython', native], ['Pyodide', browser]]) {
        assert.ok(result.tests?.length > 0, JSON.stringify(result));
        assert.equal(result.tests.every((t) => t.passed), variant === 'solution', exercise.id);
        if (variant === 'starter') assert.ok(result.tests.every((t) => !t.passed));
        report.exercises.push({ id: exercise.id, variant, runtime,
          tests: result.tests.map(({ name, test, passed }) => ({ test: test ?? name, passed })) });
      }
    }
  }
  const browserPrograms = [fences.find((f) => f[2].includes(' run'))[3],
    /<PyViz[^>]*code=\{`([\s\S]*?)`\}/.exec(mdx)[1]];
  for (const [index, code] of browserPrograms.entries()) {
    browserStdout.length = 0;
    py.globals.set('request_json', JSON.stringify({ files: { 'main.py': code },
      entry: 'main.py', mode: 'run', workdir: '/cell' }));
    const result = JSON.parse(await py.runPythonAsync('json.dumps(run(json.loads(request_json)))'));
    assert.equal(result.status, 'ok', JSON.stringify(result));
    const expected = index ? 'work:start\nping\nwork:end book' : 'True\ncoroutine created';
    assert.equal(normalize(browserStdout.join('\n')), expected);
    report.checks.push({ name: index ? 'PyViz program in Pyodide' : 'Runnable cell in Pyodide', passed: true });
  }
  await py.runPythonAsync(readFileSync(join(root, 'src/lib/pyviz/tracer.py'), 'utf8'));
  py.globals.set('trace_source', browserPrograms[1]);
  const trace = JSON.parse(await py.runPythonAsync('__sea_viz(trace_source, max_steps=600, objects=True)'));
  assert.ok(trace.steps.length > 0);
  assert.ok(!trace.error && !trace.truncated, JSON.stringify(trace));
  report.checks.push({ name: 'Actual PyViz trace in Pyodide', steps: trace.steps.length, passed: true });
  report.pyodidePython = py.runPython('import platform\nplatform.python_version()');
  for (const question of quiz.filter((q) => q.code)) {
    const output = run(['-B', '-c', question.code]);
    assert.equal(normalize(output), normalize(question.options.find((o) => o.correct).text));
    report.quiz.push({ id: question.id, stdout: output, passed: true });
  }
  report.checks.push({ name: 'Strict mypy: all Python fences and exercise solutions',
    stdout: run(['-m', 'mypy', '--strict', ...typedFiles]) });
  report.checks.push({ name: 'Actual mixed-app regression',
    stdout: run(['-B', join(lesson, 'verify_behavior.py')]) });
  report.checks.push({ name: 'Regression code strict mypy',
    stdout: run(['-m', 'mypy', '--strict', join(lesson, 'verify_behavior.py')]) });
  const ruff = spawnSync(python, ['-m', 'ruff', 'check', '--select', 'ASYNC', 'blocking_demo.py'],
    { cwd: lesson, encoding: 'utf8', env: { ...process.env, RUFF_CACHE_DIR: join(temporary, 'ruff') } });
  assert.ifError(ruff.error);
  assert.equal(ruff.status, 1);
  const ruffExpected = fences.find((f) => f[2].includes('Ruff 0.17.4 output'))[3];
  assert.equal(normalize(ruff.stdout), normalize(ruffExpected));
  report.checks.push({ name: 'Expected Ruff ASYNC251 diagnostic', passed: true });
  const debugShell = fences.find((f) => f[2].includes("Observe asyncio's slow-task warning"))[3];
  const debugCode = /<<'PY'\n([\s\S]*?)\nPY/.exec(debugShell)[1];
  const debug = spawnSync(python, ['-B', '-c', debugCode], {
    cwd: lesson, encoding: 'utf8', timeout: 30000,
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
  });
  assert.ifError(debug.error);
  assert.equal(debug.status, 0, debug.stderr);
  assert.equal(normalize(debug.stdout), normalize(report.blocks.find((b) => b.title === 'blocking_demo.py').stdout));
  const warning = debug.stderr.split('\n').find((line) =>
    /^Executing <Task finished .*coro=<AsyncClient\.get\(\).* took [\d.]+ seconds$/.test(line));
  assert.ok(warning, debug.stderr);
  const displayed = warning
    .replace(/defined at .*\/httpx\//, 'defined at .../httpx/')
    .replace(/created at .*\/asyncio\//, 'created at .../asyncio/')
    .replace(/took [\d.]+ seconds$/, 'took <N> seconds');
  const debugExpected = fences.find((f) => f[2].includes('Asyncio debug stderr excerpt'))[3];
  assert.equal(displayed, normalize(debugExpected));
  report.checks.push({ name: 'Real asyncio slow-task warning with unchanged demo output',
    passed: true, stderr: debug.stderr, displayed });
  console.log(JSON.stringify(report, null, 2));
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
