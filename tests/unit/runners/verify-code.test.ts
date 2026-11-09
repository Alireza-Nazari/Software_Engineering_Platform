/** scripts/verify-code.mjs: block extraction (pure) and an end-to-end run on a temporary lesson. */
import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error -- plain ESM script without type declarations
import { extractBlocks, extractFences } from '../../../scripts/verify-code.mjs';

const ROOT = join(__dirname, '../../..');
const FENCE = '```';

const LESSON = [
  '# Lesson',
  '',
  `${FENCE}python run title="ok.py" seed="1"`,
  'print(2 + 2)',
  FENCE,
  '',
  `${FENCE}output`,
  '4',
  FENCE,
  '',
  `${FENCE}python`,
  'print("not runnable")',
  FENCE,
  '',
  `${FENCE}python run nocheck`,
  'import time; print(time.time())',
  FENCE,
  '',
  'Some prose in between.',
  '',
  `${FENCE}output`,
  'not attached: prose separates it',
  FENCE,
  '',
  `${FENCE}sql run setup="shop"`,
  'SELECT COUNT(*) AS n FROM customers;',
  FENCE,
  '',
  `${FENCE}output`,
  'n',
  '-',
  '8',
  FENCE,
  '',
  `${FENCE}python run stdin="Ada\\n36"`,
  'print(input("Name: "), input("Age: "))',
  FENCE,
  '',
  `${FENCE}output`,
  'Name: Age: Ada 36',
  FENCE,
].join('\n');

describe('verify-code extraction', () => {
  it('finds fences with their language, meta and position', () => {
    const f = extractFences(LESSON);
    expect(f.map((x: { lang: string }) => x.lang)).toEqual(['python', 'output', 'python', 'python', 'output', 'sql', 'output', 'python', 'output']);
  });

  it('pairs runnable blocks with the directly following output block only', () => {
    const blocks = extractBlocks(LESSON, 'lesson.mdx');
    expect(blocks).toHaveLength(4);
    expect(blocks[0]).toMatchObject({ lang: 'python', title: 'ok.py', seed: '1', expected: '4', nocheck: false });
    expect(blocks[1]).toMatchObject({ nocheck: true, expected: undefined });
    expect(blocks[2]).toMatchObject({ lang: 'sql', setup: 'shop', expected: 'n\n-\n8' });
    expect(blocks[3]).toMatchObject({ stdin: 'Ada\n36' });
  });

  it('reads <RunnableCell> template literals', () => {
    const blocks = extractBlocks('<RunnableCell lang="python" title="t.py" code={`print("x")`} expected={`x`} />', 'a.mdx');
    expect(blocks).toEqual([expect.objectContaining({ lang: 'python', code: 'print("x")', expected: 'x', title: 't.py' })]);
  });
});

describe('verify-code end to end', () => {
  it('passes a correct lesson and fails a wrong one with a diff', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sea-vc-test-'));
    try {
      writeFileSync(join(dir, 'index.mdx'), LESSON);
      const ok = spawnSync(process.execPath, [join(ROOT, 'scripts/verify-code.mjs'), dir, '--json'], { encoding: 'utf8', cwd: ROOT });
      if (ok.status === 2) return; // no Python on this machine: nothing to verify
      const report = JSON.parse(ok.stdout);
      expect(report.failed, ok.stdout).toBe(0);
      expect(report.checked).toBe(4);

      writeFileSync(join(dir, 'index.mdx'), LESSON.replace('\n4\n', '\n5\n'));
      const bad = spawnSync(process.execPath, [join(ROOT, 'scripts/verify-code.mjs'), dir, '--json'], { encoding: 'utf8', cwd: ROOT });
      expect(bad.status).toBe(1);
      const r2 = JSON.parse(bad.stdout);
      expect(r2.failed).toBe(1);
      expect(r2.failures[0].reason).toMatch(/differs/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
