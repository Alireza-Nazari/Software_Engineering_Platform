import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
// @ts-expect-error — plain ESM script without types
import { findLessonDirs, lintLesson, loadPlan } from '../../../scripts/lib/content-lint.mjs';

const FIXTURES = 'tests/fixtures/content/stages';
const ctx = loadPlan();
const tmp = mkdtempSync(join(tmpdir(), 'sea-lint-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

type Result = { id: string; status: string; errors: string[]; warnings: string[]; stats: Record<string, number> };
const lintDir = (root: string): Result[] => findLessonDirs(root).map((loc: unknown) => lintLesson(loc, ctx));

describe('content linter', () => {
  it('passes the complete fixture lesson with no errors or warnings', () => {
    const [r] = lintDir(FIXTURES);
    expect(r!.id).toBe('s1/basics/identity-and-membership');
    expect(r!.errors).toEqual([]);
    expect(r!.warnings).toEqual([]);
    expect(r!.stats).toMatchObject({ quiz: 5, exercises: 3, keyPoints: 5, references: 2 });
    expect(r!.stats.diagrams).toBeGreaterThanOrEqual(1);
    expect(r!.stats.words).toBeGreaterThanOrEqual(600);
  });

  it('reports missing sections, wrong order and missing components', () => {
    const root = join(tmp, 'a');
    cpSync(FIXTURES, root, { recursive: true });
    const file = join(root, '1-python/basics/identity-and-membership/index.mdx');
    let src = readFileSync(file, 'utf8');
    src = src.replace('## Mental model', '## Wrong heading').replace('<Quiz />', '');
    src = src.replace('## Where it fits', '## Where it fits TEMP').replace('## Intuitive explanation', '## Where it fits').replace('## Where it fits TEMP', '## Intuitive explanation');
    writeFileSync(file, src);
    const [r] = lintDir(root);
    expect(r!.errors.join('\n')).toMatch(/missing section\(s\): "## Mental model"/);
    expect(r!.errors.join('\n')).toMatch(/out of order/);
    expect(r!.errors.join('\n')).toMatch(/must contain <Quiz \/>/);
    expect(r!.warnings.join('\n')).toMatch(/H2 "Wrong heading" is not a template section/);
  });

  it('downgrades quality problems to warnings for drafts but keeps schema errors', () => {
    const root = join(tmp, 'b');
    cpSync(FIXTURES, root, { recursive: true });
    const dir = join(root, '1-python/basics/identity-and-membership');
    writeFileSync(join(dir, 'index.mdx'), readFileSync(join(dir, 'index.mdx'), 'utf8').replace('status: complete', 'status: draft').replace('## Quiz\n\n<Quiz />', ''));
    writeFileSync(join(dir, 'quiz.yaml'), 'questions:\n  - id: q1\n    type: single\n    prompt: x\n    options:\n      - text: a\n        explanation: e\n');
    const [r] = lintDir(root);
    expect(r!.status).toBe('draft');
    expect(r!.errors.join('\n')).toMatch(/single-choice question needs exactly one correct option/);
    expect(r!.warnings.join('\n')).toMatch(/missing section/);
  });

  it('rejects lessons that are not in the plan or disagree with it', () => {
    const root = join(tmp, 'c');
    cpSync(FIXTURES, root, { recursive: true });
    const file = join(root, '1-python/basics/identity-and-membership/index.mdx');
    writeFileSync(file, readFileSync(file, 'utf8').replace('order: 11', 'order: 3').replace('syllabusItems: [S1-M01-I022, S1-M01-I023]', 'syllabusItems: [S1-M01-I022, S1-M01-I001]'));
    const [r] = lintDir(root);
    expect(r!.errors.join('\n')).toMatch(/order is 3, plan says 11/);
    expect(r!.errors.join('\n')).toMatch(/not assigned to this lesson in the plan: S1-M01-I001/);
  });

  it('flags placeholders and elided code in complete lessons', () => {
    const root = join(tmp, 'd');
    cpSync(FIXTURES, root, { recursive: true });
    const file = join(root, '1-python/basics/identity-and-membership/index.mdx');
    writeFileSync(file, readFileSync(file, 'utf8').replace('## Mental model\n', '## Mental model\n\nTODO write this.\n').replace("c = a\n", 'c = a\n# ...\n'));
    const [r] = lintDir(root);
    expect(r!.errors.join('\n')).toMatch(/placeholder text/);
    expect(r!.errors.join('\n')).toMatch(/elides code/);
  });

  it('is green on an empty content tree', () => {
    expect(lintDir(join(tmp, 'empty'))).toEqual([]);
  });
});
