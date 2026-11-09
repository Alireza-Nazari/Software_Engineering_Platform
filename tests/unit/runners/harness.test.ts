/**
 * The shared harness (src/lib/runners/harness.py) in real Pyodide (Node build) — the same code
 * path as src/workers/python.worker.ts — plus a parity check against CPython when one is
 * installed (the interpreter scripts/verify-code.mjs uses).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { loadPyodide } from 'pyodide';

const ROOT = join(__dirname, '../../..');
const HARNESS = readFileSync(join(ROOT, 'src/lib/runners/harness.py'), 'utf8');

type Py = Awaited<ReturnType<typeof loadPyodide>>;
let py: Py;
let runJson: (s: string) => string;
let out = '';
let stdinQueue: string[] = [];

interface HarnessResult {
  status: string;
  exit_code: number;
  prompt?: string;
  error?: { type: string; message: string; file: string | null; line: number | null; traceback: string };
  tests?: { name: string; passed: boolean; skipped?: boolean; message?: string; output?: string }[];
}

function run(request: Record<string, unknown>, stdin: string[] = []): { result: HarnessResult; output: string } {
  out = '';
  stdinQueue = [...stdin];
  const result = JSON.parse(runJson(JSON.stringify({ workdir: '/home/pyodide/work', ...request }))) as HarnessResult;
  return { result, output: out };
}

beforeAll(async () => {
  py = await loadPyodide({ indexURL: join(ROOT, 'node_modules/pyodide/') });
  const dec = new TextDecoder();
  const writer = { write: (b: Uint8Array) => ((out += dec.decode(b)), b.length) };
  py.setStdout(writer);
  py.setStderr(writer);
  py.setStdin({ stdin: () => (stdinQueue.length ? stdinQueue.shift()! : null) });
  py.FS.mkdirTree('/home/pyodide/.sea');
  py.FS.writeFile('/home/pyodide/.sea/sea_harness.py', HARNESS);
  py.runPython("import sys, json\nsys.path.insert(0, '/home/pyodide/.sea')\nimport sea_harness\ndef __sea_run_json(s):\n    return json.dumps(sea_harness.run(json.loads(s)))");
  runJson = py.globals.get('__sea_run_json');
}, 60_000);

describe('harness in Pyodide', () => {
  it('runs code as __main__ and streams stdout', () => {
    const { result, output } = run({ files: { 'main.py': 'print("hi")\nprint(__name__)' }, entry: 'main.py' });
    expect(result.status).toBe('ok');
    expect(output).toBe('hi\n__main__\n');
  });

  it('reports errors with a traceback limited to learner frames, across files', () => {
    const { result, output } = run({
      files: { 'main.py': 'import helpers\nhelpers.boom()\n', 'helpers.py': 'def boom():\n    return {}["missing"]\n' },
      entry: 'main.py',
    });
    expect(result.status).toBe('error');
    expect(result.error).toMatchObject({ type: 'KeyError', file: 'helpers.py', line: 2 });
    expect(output).toContain('File "main.py", line 2, in <module>');
    expect(output).toContain('File "helpers.py", line 2, in boom');
    expect(output).not.toMatch(/sea_harness|_pyodide|\/lib\/python/);
    expect(output.trim().split('\n').at(-1)).toBe("KeyError: 'missing'");
  });

  it('reports syntax errors with the line', () => {
    const { result } = run({ files: { 'main.py': 'x = 1\nif x\n    pass\n' }, entry: 'main.py' });
    expect(result.error).toMatchObject({ type: 'SyntaxError', file: 'main.py', line: 2 });
  });

  it('asks for more input instead of failing when stdin runs out (replay mode)', () => {
    const code = 'name = input("Name: ")\nage = input("Age: ")\nprint(name, age)';
    const first = run({ files: { 'main.py': code }, entry: 'main.py', replay_input: true });
    expect(first.result).toMatchObject({ status: 'need-input', prompt: 'Name: ' });
    const second = run({ files: { 'main.py': code }, entry: 'main.py', replay_input: true }, ['Ada']);
    expect(second.result).toMatchObject({ status: 'need-input', prompt: 'Age: ' });
    const done = run({ files: { 'main.py': code }, entry: 'main.py', replay_input: true }, ['Ada', '36']);
    expect(done.result.status).toBe('ok');
    expect(done.output).toBe('Name: Age: Ada 36\n');
  });

  it('raises EOFError when stdin runs out outside replay mode', () => {
    const { result } = run({ files: { 'main.py': 'input()' }, entry: 'main.py' });
    expect(result.error?.type).toBe('EOFError');
  });

  it('does not let `except Exception` swallow the replay signal', () => {
    const { result } = run({ files: { 'main.py': 'try:\n    x = input("? ")\nexcept Exception:\n    print("swallowed")' }, entry: 'main.py', replay_input: true });
    expect(result.status).toBe('need-input');
  });

  it('runs test_* functions pytest-style with assertion introspection and parametrize', () => {
    const code = [
      'import pytest',
      'def add(a, b):',
      '    return a + b',
      'def test_ok():',
      '    assert add(1, 2) == 3',
      'def test_bad():',
      '    assert add(2, 2) == 5',
      '@pytest.mark.parametrize("a,b,expected", [(1, 1, 2), (0, 0, 1)])',
      'def test_param(a, b, expected):',
      '    assert add(a, b) == expected',
      'def test_raises():',
      '    with pytest.raises(ZeroDivisionError):',
      '        1 / 0',
      'def test_prints():',
      '    print("captured")',
      'class TestGroup:',
      '    def test_method(self):',
      '        assert add(0.1, 0.2) == pytest.approx(0.3)',
      'if __name__ == "__main__":',
      '    raise SystemExit("must not run in test mode")',
    ].join('\n');
    const { result, output } = run({ files: { 'calc.py': code }, entry: 'calc.py', mode: 'test' });
    expect(result.status).toBe('ok');
    const byName = Object.fromEntries(result.tests!.map((t) => [t.name, t]));
    expect(Object.keys(byName)).toEqual(['test_ok', 'test_bad', 'test_param[1-1-2]', 'test_param[0-0-1]', 'test_raises', 'test_prints', 'TestGroup::test_method']);
    expect(byName.test_ok!.passed).toBe(true);
    expect(byName.test_bad!.passed).toBe(false);
    expect(byName.test_bad!.message).toBe('assert add(2, 2) == 5\n +  where add(2, 2) = 4');
    expect(byName['test_param[0-0-1]']!.passed).toBe(false);
    expect(byName.test_raises!.passed).toBe(true);
    expect(byName.test_prints!.output).toBe('captured\n');
    expect(byName['TestGroup::test_method']!.passed).toBe(true);
    expect(output).toBe(''); // test output is captured per test
  });

  it('runs exercise tests against the solution in one namespace', () => {
    const { result } = run({ files: { 'solution.py': 'def double(x):\n    return x * 2\n' }, entry: 'solution.py', mode: 'test', tests: 'def test_double():\n    assert double(4) == 8\n' });
    expect(result.tests).toEqual([expect.objectContaining({ name: 'test_double', passed: true })]);
  });

  it('re-imports edited learner modules between runs', () => {
    run({ files: { 'main.py': 'import util\nprint(util.V)', 'util.py': 'V = 1' }, entry: 'main.py' });
    const { output } = run({ files: { 'main.py': 'import util\nprint(util.V)', 'util.py': 'V = 2' }, entry: 'main.py' });
    expect(output).toBe('2\n');
  });

  it('applies the seed and the setup prelude', () => {
    const setup = { name: 'sample_data', code: readFileSync(join(ROOT, 'public/seeds/python/sample_data.py'), 'utf8') };
    const a = run({ files: { 'main.py': 'import random\nprint(random.random(), len(PEOPLE))' }, entry: 'main.py', seed: '7', setup });
    const b = run({ files: { 'main.py': 'import random\nprint(random.random(), len(PEOPLE))' }, entry: 'main.py', seed: '7', setup });
    expect(a.result.status).toBe('ok');
    expect(a.output).toBe(b.output);
    expect(a.output.trim().endsWith(' 5')).toBe(true);
  });

  it('maps sys.exit to an exit status', () => {
    expect(run({ files: { 'main.py': 'import sys\nsys.exit(0)' }, entry: 'main.py' }).result.status).toBe('ok');
    expect(run({ files: { 'main.py': 'import sys\nsys.exit(3)' }, entry: 'main.py' }).result).toMatchObject({ status: 'exit', exit_code: 3 });
  });
});

// ------------------------------------------------------------------ parity with CPython

function findCPython(): string | null {
  const uv = spawnSync('uv', ['python', 'find', '3.14'], { encoding: 'utf8' });
  const candidates = [process.env.PYTHON, uv.status === 0 ? uv.stdout.trim() : undefined, 'python3.14'].filter(Boolean) as string[];
  for (const c of candidates) if (spawnSync(c, ['-c', 'import sys; assert sys.version_info >= (3, 14)']).status === 0) return c;
  return null;
}
const cpython = findCPython();

describe.skipIf(!cpython)('harness parity: Pyodide vs CPython 3.14', () => {
  const programs: Record<string, string> = {
    error: 'def f(xs):\n    return xs[3]\nprint("before")\nf([1, 2])\n',
    syntax: 'print("a"\n',
    types: 'print([1, "a", None], {"k": (1,)}, 10 / 3, 2 ** 100)\n',
  };
  for (const [name, code] of Object.entries(programs)) {
    it(`prints the same for "${name}"`, () => {
      const browser = run({ files: { 'main.py': code }, entry: 'main.py' }).output;
      const script = `import sys, io, json\nsys.path.insert(0, ${JSON.stringify(join(ROOT, 'src/lib/runners'))})\nimport harness\nbuf = io.StringIO()\nsys.stdout = sys.stderr = buf\nharness.run(json.loads(sys.argv[1]))\nsys.__stdout__.write(buf.getvalue())`;
      const r = spawnSync(cpython!, ['-B', '-c', script, JSON.stringify({ files: { 'main.py': code }, entry: 'main.py', workdir: join(ROOT, 'node_modules/.cache/sea-parity') })], { encoding: 'utf8' });
      expect(r.stdout).toBe(browser);
    });
  }
});
