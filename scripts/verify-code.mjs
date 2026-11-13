#!/usr/bin/env node
// Code verifier (SPEC Part 11 "Content QA"): extracts every runnable block from the lessons,
// runs it with REAL CPython (and SQLite / Node for SQL and TypeScript blocks) through the same
// harness the browser uses (src/lib/runners/harness.py), and fails when the printed output
// differs from the ```output block shown in the lesson. Also runs the tests of every Python
// coding / debugging exercise against its solution (exercises.yaml).
//
//   node scripts/verify-code.mjs                        all lessons under content/stages
//   node scripts/verify-code.mjs 1-python/basics        only lesson paths containing this text
//   node scripts/verify-code.mjs path/to/lesson/index.mdx  (files or folders, several allowed)
//   --fixtures      also verify tests/fixtures/content
//   --python=BIN    interpreter (default: $PYTHON, then `uv python find <pyodide version>`,
//                   then python3.<minor>, then python3)
//   --jobs=N        parallel interpreter processes (default: CPU count)
//   --timeout=S     per-block time limit in seconds (default 10)
//   --no-exercises  skip exercises.yaml
//   --json          machine-readable report
//   --verbose       list every block, not only failures
//
// Block syntax (same as the remark plugin, src/lib/markdown/remark-runnable-cells.mjs):
//   ```python run title="app.py" seed="42" setup="sample_data"     ```sql run setup="shop"
//   ```output                                                       ```ts run
//   Meta understood here only: stdin="Ada\n36"  lines fed to input() (\n separates lines).
//   `nocheck` blocks run, but their output is not compared (a crash is a warning).
//
// Comparison: stdout and stderr interleaved as printed; trailing whitespace on each line and
// trailing blank lines are ignored (src/lib/runners/compare.ts). Exit 1 on any failure.
// Owner: runners.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseMeta } from '../src/lib/markdown/meta.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HARNESS = join(ROOT, 'src/lib/runners/harness.py');
const SEEDS = join(ROOT, 'public/seeds');

// ------------------------------------------------------------------ arguments

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const opt = (name, dflt) => {
  const a = argv.find((x) => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : dflt;
};
const json = flag('json');
const verbose = flag('verbose');
const withExercises = !flag('no-exercises');
const jobs = Math.max(1, Number(opt('jobs', String(Math.max(1, cpus().length - 1)))) || 1);
const timeoutS = Math.max(1, Number(opt('timeout', '10')) || 10);
const filters = argv.filter((a) => !a.startsWith('--'));

const tty = process.stdout.isTTY && !json;
const c = (code, s) => (tty ? `\x1b[${code}m${s}\x1b[0m` : s);
const log = (...a) => {
  if (!json) console.log(...a);
};

// ------------------------------------------------------------------ interpreter

function pyodidePython() {
  try {
    const lock = JSON.parse(readFileSync(join(ROOT, 'node_modules/pyodide/pyodide-lock.json'), 'utf8'));
    return String(lock.info?.python ?? '');
  } catch {
    return '';
  }
}

function version(bin) {
  const r = spawnSync(bin, ['-c', 'import platform; print(platform.python_version())'], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}

function findPython(target) {
  const minor = target.split('.').slice(0, 2).join('.');
  const candidates = [];
  if (opt('python')) candidates.push(opt('python'));
  if (process.env.PYTHON) candidates.push(process.env.PYTHON);
  // Shared verification venv with the course's third-party packages (django, fastapi, pydantic, ...).
  const venvPy = join(ROOT, '.verify-env/bin/python');
  if (existsSync(venvPy)) candidates.push(venvPy);
  if (minor) {
    const uv = spawnSync('uv', ['python', 'find', minor], { encoding: 'utf8' });
    if (uv.status === 0 && uv.stdout.trim()) candidates.push(uv.stdout.trim());
    candidates.push(`python${minor}`);
  }
  candidates.push('python3', 'python');
  for (const bin of candidates) {
    const v = version(bin);
    if (v) return { bin, version: v };
  }
  return null;
}

// ------------------------------------------------------------------ extraction

const LANGS = { python: 'python', py: 'python', sql: 'sql', ts: 'ts', typescript: 'ts' };

/** Fenced code blocks of a Markdown/MDX file: { lang, meta, code, line, endLine }. */
export function extractFences(text) {
  const lines = text.split(/\r?\n/);
  const fences = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^(\s*)(`{3,}|~{3,})\s*([\w+-]*)\s*(.*)$/.exec(lines[i]);
    if (!m) continue;
    const [, indent, marker, lang, meta] = m;
    const body = [];
    let j = i + 1;
    const close = new RegExp(`^\\s*${marker[0] === '`' ? '`' : '~'}{${marker.length},}\\s*$`);
    while (j < lines.length && !close.test(lines[j])) {
      body.push(indent && lines[j].startsWith(indent) ? lines[j].slice(indent.length) : lines[j]);
      j++;
    }
    fences.push({ lang: lang.toLowerCase(), meta: meta.trim(), code: body.join('\n'), line: i + 1, endLine: j + 1 });
    i = j;
  }
  return fences;
}

function unescapeMeta(s) {
  return s.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\\\/g, '\\');
}

/** Runnable blocks of one lesson file (fence syntax and <RunnableCell code={`…`} /> literals). */
export function extractBlocks(text, file) {
  const fences = extractFences(text);
  const lines = text.split(/\r?\n/);
  const blocks = [];
  for (let k = 0; k < fences.length; k++) {
    const f = fences[k];
    const lang = LANGS[f.lang];
    if (!lang) continue;
    const { flags, attrs } = parseMeta(f.meta);
    if (!flags.has('run')) continue;
    let expected;
    const next = fences[k + 1];
    if (next && next.lang === 'output') {
      const between = lines.slice(f.endLine, next.line - 1);
      if (between.every((l) => !l.trim())) {
        expected = next.code;
        k++;
      }
    }
    blocks.push({
      file,
      line: f.line,
      lang,
      code: f.code,
      expected,
      title: attrs.title,
      seed: attrs.seed,
      setup: attrs.setup,
      stdin: attrs.stdin !== undefined ? unescapeMeta(attrs.stdin) : undefined,
      nocheck: flags.has('nocheck'),
    });
  }
  // JSX form with template literals (no ${} interpolation).
  const jsx = /<RunnableCell\b([^>]*?)\/>/gs;
  let m;
  while ((m = jsx.exec(text))) {
    const attrsText = m[1];
    const get = (name) => {
      const t = new RegExp(`\\b${name}=\\{\`([\\s\\S]*?)\`\\}`).exec(attrsText);
      if (t && !t[1].includes('${')) return t[1].replace(/\\`/g, '`');
      const q = new RegExp(`\\b${name}="([^"]*)"`).exec(attrsText);
      return q ? q[1] : undefined;
    };
    const lang = LANGS[get('lang') ?? ''];
    const code = get('code');
    if (!lang || code === undefined) continue;
    blocks.push({
      file,
      line: text.slice(0, m.index).split('\n').length,
      lang,
      code,
      expected: get('expected'),
      title: get('title'),
      seed: get('seed'),
      setup: get('setup'),
      stdin: get('stdin'),
      nocheck: /\bnocheck\b/.test(attrsText.replace(/\{`[\s\S]*?`\}/g, '')),
    });
  }
  return blocks;
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.mdx') || e.name === 'exercises.yaml') out.push(p);
  }
  return out;
}

// ------------------------------------------------------------------ the CPython driver

const DRIVER = String.raw`
import io, json, os, sys, signal, sqlite3, importlib.util
from decimal import Decimal

spec = importlib.util.spec_from_file_location("sea_harness", sys.argv[1])
harness = importlib.util.module_from_spec(spec)
sys.modules["sea_harness"] = harness
spec.loader.exec_module(harness)

class Recorder(io.TextIOBase):
    def __init__(self, sink):
        self.sink = sink
    def writable(self):
        return True
    def write(self, s):
        self.sink.append(s)
        return len(s)

class VerifyTimeout(BaseException):
    pass

def on_alarm(signum, frame):
    raise VerifyTimeout("time limit exceeded")

def js_number(v):
    if isinstance(v, bool):
        return str(int(v))
    if isinstance(v, int):
        return str(v)
    if v != v:
        return "NaN"
    if v in (float("inf"), float("-inf")):
        return "Infinity" if v > 0 else "-Infinity"
    if v.is_integer() and abs(v) < 1e21:
        return str(int(v))
    if 1e-6 <= abs(v) < 1e21:
        return format(Decimal(repr(v)), "f")
    mant, exp = repr(v).split("e")
    return f"{mant}e{'-' if exp.startswith('-') else '+'}{int(exp.lstrip('+-'))}"

def sql_value(v):
    if v is None:
        return "NULL"
    if isinstance(v, (bytes, bytearray, memoryview)):
        return "x'" + bytes(v).hex() + "'"
    if isinstance(v, (int, float)):
        return js_number(v)
    return str(v)

def sql_table(columns, rows):
    cells = [[sql_value(x) for x in r] for r in rows]
    widths = [max([len(c)] + [len(r[i]) for r in cells]) for i, c in enumerate(columns)]
    line = lambda cs: " | ".join(c.ljust(widths[i]) for i, c in enumerate(cs)).rstrip()
    return "\n".join([line(columns), "-+-".join("-" * w for w in widths)] + [line(r) for r in cells])

def statements(sql):
    buf = ""
    for ch in sql:
        buf += ch
        if ch == ";" and sqlite3.complete_statement(buf):
            if buf.strip(" \t\r\n;"):
                yield buf
            buf = ""
    if buf.strip() and buf.strip(" \t\r\n;"):
        stripped = "\n".join(l for l in buf.splitlines() if not l.strip().startswith("--")).strip()
        if stripped:
            yield buf

def run_sql(seed_sql, sql):
    db = sqlite3.connect(":memory:", isolation_level=None)
    sets = []
    try:
        if seed_sql:
            db.executescript(seed_sql)
        for stmt in statements(sql):
            cur = db.execute(stmt)
            if cur.description:
                cols = [d[0] for d in cur.description]
                sets.append(sql_table(cols, cur.fetchall()))
        return {"status": "ok", "output": "\n\n".join(sets)}
    except sqlite3.Error as e:
        return {"status": "error", "output": f"Error: {e}"}
    finally:
        db.close()

jobs = json.load(open(sys.argv[2], encoding="utf-8"))
real_stdout = sys.stdout
results = []
use_alarm = hasattr(signal, "setitimer")
if use_alarm:
    signal.signal(signal.SIGALRM, on_alarm)
for job in jobs:
    if job["lang"] == "sql":
        results.append(run_sql(job.get("seed_sql"), job["code"]))
        continue
    sink = []
    rec = Recorder(sink)
    sys.stdout, sys.stderr = rec, rec
    sys.stdin = io.StringIO(job.get("stdin") or "")
    status, tests, error = "ok", None, None
    try:
        if use_alarm:
            signal.setitimer(signal.ITIMER_REAL, job["timeout"])
        res = harness.run(job["request"])
        status, tests, error = res["status"], res.get("tests"), res.get("error")
        if error and error.get("type") == "VerifyTimeout":
            status = "timeout"
    except VerifyTimeout:
        status = "timeout"
    finally:
        if use_alarm:
            signal.setitimer(signal.ITIMER_REAL, 0)
        sys.stdout, sys.stderr, sys.stdin = real_stdout, sys.__stderr__, sys.__stdin__
    results.append({"status": status, "output": "".join(sink), "tests": tests, "error": error})
json.dump(results, real_stdout)
`;

// ------------------------------------------------------------------ comparison (mirrors compare.ts)

const normalize = (s) =>
  s
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/[ \t]+$/, ''))
    .join('\n')
    .replace(/^\n+/, '')
    .replace(/\n+$/, '');

function diff(expected, actual) {
  const a = normalize(expected).split('\n');
  const b = normalize(actual).split('\n');
  const out = [];
  for (let i = 0; i < Math.max(a.length, b.length) && out.length < 24; i++) {
    if (a[i] === b[i]) out.push(`    ${a[i]}`);
    else {
      if (a[i] !== undefined) out.push(c('31', `  - ${a[i]}`));
      if (b[i] !== undefined) out.push(c('32', `  + ${b[i]}`));
    }
  }
  return out.join('\n');
}

const fileNameFor = (title, lang) => {
  const ext = { python: 'py', sql: 'sql', ts: 'ts' }[lang];
  if (title && new RegExp(`\\.${ext}$`).test(title) && /^[\w.-]+$/.test(title)) return title;
  const base = (title ?? '')
    .toLowerCase()
    .replace(/\.[a-z]+$/, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return `${base || (lang === 'sql' ? 'query' : 'main')}.${ext}`;
};

// ------------------------------------------------------------------ TypeScript (Node)

let tsRunner;
async function loadTsRunner() {
  if (tsRunner !== undefined) return tsRunner;
  try {
    const { transform } = await import('sucrase');
    const { formatLogArgs } = await import(pathToFileURL(join(ROOT, 'src/lib/runners/inspect.ts')).href);
    const vm = await import('node:vm');
    tsRunner = async (code) => {
      const out = [];
      const push = (a) => out.push(`${formatLogArgs(a)}\n`);
      const console = { log: (...a) => push(a), info: (...a) => push(a), debug: (...a) => push(a), warn: (...a) => push(a), error: (...a) => push(a) };
      let status = 'ok';
      try {
        const js = transform(code, { transforms: ['typescript', 'imports'], production: true }).code;
        const ctx = vm.createContext({ console, setTimeout, clearTimeout, setInterval, clearInterval, exports: {}, module: { exports: {} } });
        await vm.runInContext(`(async () => {\n${js}\n})()`, ctx, { timeout: timeoutS * 1000 });
        await new Promise((r) => setTimeout(r, 20));
      } catch (err) {
        status = 'error';
        out.push(`Uncaught ${err?.name ?? 'Error'}: ${err?.message ?? String(err)}\n`);
      }
      return { status, output: out.join('') };
    };
  } catch (err) {
    tsRunner = null;
    if (!json) console.warn(c('33', `verify-code: TypeScript blocks skipped (${err.message})`));
  }
  return tsRunner;
}

// ------------------------------------------------------------------ main

async function runBatch(python, jobsForFile, workroot) {
  const jobFile = join(workroot, `jobs-${Math.random().toString(36).slice(2)}.json`);
  writeFileSync(jobFile, JSON.stringify(jobsForFile));
  const driverFile = join(workroot, 'driver.py');
  return new Promise((resolveP) => {
    const child = spawn(python, ['-B', '-I', driverFile, HARNESS, jobFile], { cwd: workroot });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    const killer = setTimeout(() => child.kill('SIGKILL'), (jobsForFile.length * timeoutS + 30) * 1000);
    child.on('close', (code) => {
      clearTimeout(killer);
      try {
        resolveP(JSON.parse(stdout));
      } catch {
        resolveP(jobsForFile.map(() => ({ status: 'crash', output: `verify-code: the interpreter exited with ${code}.\n${stderr.slice(-2000)}` })));
      }
    });
  });
}

/** Writes coverage/code-verification.json (read by scripts/check-coverage.mjs) after a full run. */
function writeVerification(perLesson) {
  if (filters.length || flag('fixtures')) return; // partial runs must not overwrite the full result
  try {
    const plan = JSON.parse(readFileSync(join(ROOT, 'coverage/plan.json'), 'utf8'));
    const byDir = new Map(plan.lessons.map((l) => [`content/stages/${l.stageDir}/${l.module}/${l.slug}`, l.id]));
    const lessons = {};
    for (const [dir, t] of perLesson) {
      const id = byDir.get(dir);
      if (id) lessons[id] = t;
    }
    writeFileSync(join(ROOT, 'coverage/code-verification.json'), `${JSON.stringify({ lessons }, null, 2)}\n`);
  } catch {
    // No plan (fresh checkout before `npm run syllabus`): coverage simply reports no verification data.
  }
}

async function main() {
  const roots = [join(ROOT, 'content/stages')];
  if (flag('fixtures')) roots.push(join(ROOT, 'tests/fixtures/content'));
  let files = [];
  const explicit = filters.filter((f) => existsSync(resolve(f)));
  if (explicit.length) for (const f of explicit) files.push(...(statSync(resolve(f)).isDirectory() ? walk(resolve(f)) : [resolve(f)]));
  else for (const r of roots) files.push(...walk(r));
  const textFilters = filters.filter((f) => !existsSync(resolve(f)));
  if (textFilters.length) files = files.filter((f) => textFilters.some((t) => f.includes(t)));
  files = [...new Set(files)].sort();

  const target = pyodidePython();
  const py = findPython(target);
  if (!py) {
    console.error('verify-code: no Python interpreter found. Install CPython or pass --python=/path/to/python3.');
    process.exit(2);
  }
  const sameMinor = target && py.version.split('.').slice(0, 2).join('.') === target.split('.').slice(0, 2).join('.');
  log(`verify-code: CPython ${py.version} (${py.bin})${target ? `; browser runtime is Pyodide's Python ${target}` : ''}`);
  if (target && !sameMinor) log(c('33', `verify-code: warning: interpreter ${py.version} differs from the browser's ${target}; tracebacks and reprs may differ.`));

  // Build jobs per file.
  const workroot = mkdtempSync(join(tmpdir(), 'sea-verify-'));
  writeFileSync(join(workroot, 'driver.py'), DRIVER);
  const units = []; // { file, items: [{ kind, block|exercise, job }] }
  let jobIndex = 0;
  for (const file of files) {
    const items = [];
    if (file.endsWith('.mdx')) {
      for (const b of extractBlocks(readFileSync(file, 'utf8'), file)) {
        const name = fileNameFor(b.title, b.lang);
        if (b.lang === 'ts') {
          items.push({ kind: 'block', block: b, job: null });
          continue;
        }
        const job = { lang: b.lang, timeout: timeoutS };
        if (b.lang === 'sql') {
          job.code = b.code;
          if (b.setup) {
            const p = join(SEEDS, `${b.setup}.sql`);
            if (!existsSync(p)) {
              items.push({ kind: 'block', block: b, job: null, missing: `seed database "${b.setup}" not found (${relative(ROOT, p)})` });
              continue;
            }
            job.seed_sql = readFileSync(p, 'utf8');
          }
        } else {
          let setup;
          if (b.setup) {
            const p = join(SEEDS, 'python', `${b.setup}.py`);
            if (!existsSync(p)) {
              items.push({ kind: 'block', block: b, job: null, missing: `setup module "${b.setup}" not found (${relative(ROOT, p)})` });
              continue;
            }
            setup = { name: b.setup, code: readFileSync(p, 'utf8') };
          }
          job.stdin = b.stdin ?? '';
          job.request = { files: { [name]: b.code }, entry: name, mode: 'run', seed: b.seed, setup, workdir: join(workroot, `w${jobIndex++}`) };
        }
        items.push({ kind: 'block', block: b, job });
      }
    } else if (withExercises) {
      const { parse } = await import('yaml');
      let data;
      try {
        data = parse(readFileSync(file, 'utf8'));
      } catch (err) {
        items.push({ kind: 'exercise', exercise: { id: '(file)', file }, job: null, missing: `exercises.yaml does not parse: ${err.message}` });
      }
      for (const ex of data?.exercises ?? []) {
        if (ex.lang !== 'python' || !ex.solution || !ex.tests) continue;
        const mk = (code) => ({ lang: 'python', timeout: timeoutS, stdin: '', request: { files: { 'solution.py': code }, entry: 'solution.py', mode: 'test', tests: ex.tests, workdir: join(workroot, `w${jobIndex++}`) } });
        items.push({ kind: 'exercise', exercise: { ...ex, file }, job: mk(ex.solution) });
        if (ex.kind === 'debugging' && ex.starter) items.push({ kind: 'starter', exercise: { ...ex, file }, job: mk(ex.starter) });
      }
    }
    if (items.length) units.push({ file, items });
  }

  // Run python/sql batches in parallel (one interpreter per lesson file).
  const queue = units.filter((u) => u.items.some((i) => i.job));
  const workers = Array.from({ length: Math.min(jobs, queue.length) }, async () => {
    for (;;) {
      const u = queue.shift();
      if (!u) return;
      const withJobs = u.items.filter((i) => i.job);
      const res = await runBatch(py.bin, withJobs.map((i) => i.job), workroot);
      withJobs.forEach((i, k) => (i.result = res[k]));
    }
  });
  await Promise.all(workers);
  // TypeScript blocks in this process.
  for (const u of units)
    for (const i of u.items)
      if (i.kind === 'block' && i.block.lang === 'ts' && !i.missing) {
        const run = await loadTsRunner();
        i.result = run ? await run(i.block.code) : { status: 'skipped', output: '' };
      }
  rmSync(workroot, { recursive: true, force: true });

  // Evaluate.
  const report = { python: py.version, files: units.length, checked: 0, passed: 0, failed: 0, skipped: 0, warnings: 0, failures: [], warningsList: [] };
  const perLesson = new Map(); // lesson folder (relative to content/) -> { blocks, verified, failed }
  for (const u of units) {
    const rel = relative(ROOT, u.file).split(sep).join('/');
    const tally = perLesson.get(dirname(rel)) ?? { blocks: 0, verified: 0, failed: 0 };
    perLesson.set(dirname(rel), tally);
    const before = { passed: report.passed, failed: report.failed };
    tally.blocks += u.items.length;
    for (const i of u.items) {
      const where = i.block ? `${rel}:${i.block.line}${i.block.title ? ` (${i.block.title})` : ''}` : `${rel} exercise "${i.exercise.id}"`;
      const fail = (reason, details = '') => {
        report.failed++;
        report.failures.push({ where, reason, details });
      };
      const warn = (reason, details = '') => {
        report.warnings++;
        report.warningsList.push({ where, reason, details });
      };
      if (i.missing) {
        fail(i.missing);
        continue;
      }
      const r = i.result;
      if (!r || r.status === 'skipped') {
        report.skipped++;
        continue;
      }
      report.checked++;
      if (r.status === 'crash') {
        fail('the interpreter crashed', r.output);
        continue;
      }
      if (r.status === 'timeout') {
        fail(`did not finish within ${timeoutS} s`);
        continue;
      }
      if (i.kind === 'exercise') {
        const failedTests = (r.tests ?? []).filter((t) => !t.passed);
        if (r.status !== 'ok') fail(`the solution raised ${r.error?.type ?? r.status}`, r.output);
        else if (!(r.tests ?? []).length) fail('no test_* functions were found in tests');
        else if (failedTests.length) fail(`${failedTests.length} test(s) fail against the solution`, failedTests.map((t) => `${t.name}\n${t.message ?? ''}`).join('\n\n'));
        else {
          report.passed++;
          if (verbose) log(`${c('32', 'ok')}    ${where} (${r.tests.length} tests)`);
        }
        continue;
      }
      if (i.kind === 'starter') {
        const allPass = r.status === 'ok' && (r.tests ?? []).length > 0 && r.tests.every((t) => t.passed);
        if (allPass) warn('the buggy starter code passes every test, so the tests do not catch the bug');
        else report.passed++;
        continue;
      }
      const b = i.block;
      if (b.nocheck) {
        if (r.status === 'error') warn(`nocheck block raised ${r.error?.type ?? 'an error'}`, r.output);
        else report.passed++;
        if (verbose) log(`${c('2', 'skip')}  ${where} (nocheck)`);
        continue;
      }
      if (b.expected === undefined) {
        if (r.status === 'error' || r.status === 'exit') fail(`raised ${r.error?.type ?? 'an error'} and has no expected output block`, r.output);
        else {
          report.passed++;
          warn('no ```output block follows this runnable block');
        }
        continue;
      }
      if (normalize(b.expected) === normalize(r.output)) {
        report.passed++;
        if (verbose) log(`${c('32', 'ok')}    ${where}`);
      } else {
        let hint = '';
        if (r.error?.type === 'EOFError') hint = '\n  (the code reads input(): add stdin="line 1\\nline 2" to the fence meta)';
        fail('output differs from the expected output', `${diff(b.expected, r.output)}${hint}`);
      }
    }
    if (u.file.endsWith('.mdx')) {
      tally.verified += report.passed - before.passed;
      tally.failed += report.failed - before.failed;
    } else tally.blocks -= u.items.length; // exercises.yaml: not code blocks, reported separately
  }
  writeVerification(perLesson);

  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const f of report.failures) {
      log(`\n${c('31', 'FAIL')}  ${c('1', f.where)}\n      ${f.reason}`);
      if (f.details) log(f.details.split('\n').map((l) => `      ${l}`).join('\n'));
    }
    for (const w of report.warningsList) log(`${c('33', 'warn')}  ${w.where}: ${w.reason}`);
    log(
      `\nverify-code: ${report.files} file(s), ${report.checked} block(s) run, ${report.passed} passed, ${report.failed} failed, ${report.skipped} skipped, ${report.warnings} warning(s)`,
    );
  }
  process.exit(report.failed > 0 ? 1 : 0);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
