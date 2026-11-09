// Coverage checker (SPEC Part 15). Loads coverage/syllabus.json, coverage/plan.json and every
// lesson (front matter + data files, linted by scripts/lib/content-lint.mjs) and writes:
//   coverage/coverage.json    machine-readable (shape: src/contracts/coverage.ts) for /coverage
//   coverage/report.md        human-readable per-stage report
//   coverage/traceability.md  syllabus item -> lesson -> status
// An item counts as covered only when its primary lesson exists, is `status: complete` and
// passes the linter. The checker never claims completeness while anything is missing.
//
// Fails (exit 1) when: a syllabus record is unassigned or assigned twice; the plan is stale
// (syllabus hash differs); a lesson folder is not in the plan; a complete lesson has lint
// errors. With --strict it also fails while any item is uncovered (final acceptance).
// Optional input: coverage/code-verification.json from scripts/verify-code.mjs (runners):
//   { "lessons": { "<lessonId>": { "blocks": n, "verified": n, "failed": n } } }
// Owner: foundation.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { lintAll } from './lib/content-lint.mjs';

const strict = process.argv.includes('--strict');
const quiet = process.argv.includes('--quiet');

const syllabus = JSON.parse(readFileSync('coverage/syllabus.json', 'utf8'));
const { ctx, lessons: linted, stageErrors } = lintAll();
const { plan } = ctx;
const verification = existsSync('coverage/code-verification.json') ? JSON.parse(readFileSync('coverage/code-verification.json', 'utf8')) : { lessons: {} };

const errors = [];
if (plan.syllabusSha256 !== syllabus.sourceSha256) errors.push('coverage/plan.json was built from a different syllabus; run `npm run syllabus`');

// ---- every syllabus record maps to exactly one primary lesson
const owner = new Map();
for (const l of plan.lessons) {
  for (const id of l.items) {
    if (owner.has(id)) errors.push(`${id} is assigned to two lessons: ${owner.get(id)} and ${l.id}`);
    owner.set(id, l.id);
  }
}
const unassigned = syllabus.items.filter((i) => !owner.has(i.id));
if (unassigned.length) errors.push(`${unassigned.length} syllabus record(s) are not assigned to any lesson: ${unassigned.slice(0, 15).map((i) => i.id).join(', ')}${unassigned.length > 15 ? ' …' : ''}`);
const known = new Set(syllabus.items.map((i) => i.id));
const unknown = [...owner.keys()].filter((id) => !known.has(id));
if (unknown.length) errors.push(`plan references unknown syllabus ids: ${unknown.slice(0, 10).join(', ')}`);

// ---- lesson files vs plan
const lintById = new Map();
for (const l of linted) {
  if (lintById.has(l.id)) errors.push(`two lesson folders resolve to ${l.id}`);
  lintById.set(l.id, l);
  if (!ctx.lessonsById.has(l.id)) errors.push(`lesson folder ${l.path} (${l.id}) is not in the plan`);
  if (l.status === 'complete' && l.errors.length) errors.push(`complete lesson ${l.id} fails the linter (${l.errors.length} error(s)) — fix it or set status: draft`);
}
errors.push(...stageErrors);

// ---- per lesson
const lessonRows = plan.lessons.map((pl) => {
  const lint = lintById.get(pl.id);
  const status = lint ? (lint.status === 'complete' ? 'complete' : 'draft') : 'missing';
  const counted = status === 'complete' && lint.errors.length === 0;
  const s = lint?.stats ?? {};
  return {
    id: pl.id,
    stage: pl.stage,
    status,
    counted,
    items: pl.items.length,
    diagrams: s.diagrams ?? 0,
    exercises: s.exercises ?? 0,
    quiz: s.quiz ?? 0,
    codeBlocks: s.codeBlocks ?? 0,
    words: s.words ?? 0,
    errors: lint?.errors ?? [],
    warnings: lint?.warnings ?? [],
    _refs: s.references ?? 0,
    _refsVerified: s.referencesVerified ?? 0,
    _minutes: pl.minutes,
  };
});
const rowById = new Map(lessonRows.map((r) => [r.id, r]));

// ---- per stage
const stages = plan.stages.map((st) => {
  const rows = lessonRows.filter((r) => r.stage === st.number);
  const items = syllabus.items.filter((i) => i.stage === st.number);
  const covered = items.filter((i) => rowById.get(owner.get(i.id))?.counted).length;
  const v = rows.reduce(
    (a, r) => {
      const ver = verification.lessons?.[r.id];
      a.blocks += ver?.blocks ?? 0;
      a.verified += ver?.verified ?? 0;
      return a;
    },
    { blocks: 0, verified: 0 },
  );
  const written = rows.filter((r) => r.status !== 'missing');
  return {
    stage: st.number,
    title: st.title,
    provisional: st.provisional,
    items: { total: items.length, awareness: items.filter((i) => i.awareness).length, covered },
    lessons: {
      planned: rows.length,
      complete: rows.filter((r) => r.status === 'complete').length,
      draft: rows.filter((r) => r.status === 'draft').length,
      missing: rows.filter((r) => r.status === 'missing').length,
    },
    minutes: { planned: rows.reduce((a, r) => a + r._minutes, 0), complete: rows.filter((r) => r.counted).reduce((a, r) => a + r._minutes, 0) },
    assets: {
      diagrams: rows.reduce((a, r) => a + r.diagrams, 0),
      exercises: rows.reduce((a, r) => a + r.exercises, 0),
      quizzes: rows.filter((r) => r.quiz > 0).length,
      codeBlocks: rows.reduce((a, r) => a + r.codeBlocks, 0),
      codeVerified: v.verified,
      lessonsWithoutDiagram: written.filter((r) => r.diagrams === 0).length,
      lessonsWithoutQuiz: written.filter((r) => r.quiz === 0).length,
      lessonsWithoutExercises: written.filter((r) => r.exercises === 0).length,
    },
    references: {
      total: rows.reduce((a, r) => a + r._refs, 0),
      verified: rows.reduce((a, r) => a + r._refsVerified, 0),
      awaiting: rows.reduce((a, r) => a + (r._refs - r._refsVerified), 0),
    },
    lint: { errors: rows.reduce((a, r) => a + r.errors.length, 0), warnings: rows.reduce((a, r) => a + r.warnings.length, 0) },
  };
});

const total = syllabus.items.length;
const coveredAll = stages.reduce((a, s) => a + s.items.covered, 0);
const report = {
  generated: new Date().toISOString(),
  syllabusSha256: syllabus.sourceSha256,
  overall: {
    total,
    awareness: syllabus.items.filter((i) => i.awareness).length,
    covered: coveredAll,
    lessonsPlanned: plan.lessons.length,
    lessonsComplete: lessonRows.filter((r) => r.status === 'complete').length,
    lessonsDraft: lessonRows.filter((r) => r.status === 'draft').length,
    percent: total ? Math.floor((coveredAll / total) * 1000) / 10 : 0,
  },
  stages,
  lessons: lessonRows.map(({ _refs, _refsVerified, _minutes, ...r }) => r),
  errors,
};
writeFileSync('coverage/coverage.json', JSON.stringify(report, null, 2));

// ---- report.md
const pct = (a, b) => (b ? `${Math.floor((a / b) * 1000) / 10}%` : '—');
const md = [];
md.push('# Curriculum coverage report', '');
md.push(`Generated ${report.generated} by \`scripts/check-coverage.mjs\`. Syllabus SHA-256 \`${syllabus.sourceSha256.slice(0, 12)}…\`.`, '');
md.push('An item counts as covered only when its primary lesson exists, is marked `complete` and passes the content linter. Planned but unwritten lessons are never counted.', '');
md.push(`**Overall: ${coveredAll} / ${total} syllabus items covered (${pct(coveredAll, total)}).** Lessons: ${report.overall.lessonsComplete} complete, ${report.overall.lessonsDraft} draft, ${plan.lessons.length - report.overall.lessonsComplete - report.overall.lessonsDraft} not yet written, of ${plan.lessons.length} planned.`, '');
if (coveredAll < total) md.push(`> The curriculum is **not complete**: ${total - coveredAll} required items have no complete lesson yet.`, '');
md.push('| Stage | Plan | Items covered | Lessons complete / draft / missing | Diagrams | Exercises | Lessons with quiz | Code blocks (verified) | References verified / awaiting | Lint errors |');
md.push('|---|---|---|---|---|---|---|---|---|---|');
for (const s of stages) {
  md.push(`| ${s.stage} ${s.title} | ${s.provisional ? 'provisional' : 'designed'} | ${s.items.covered} / ${s.items.total} (${pct(s.items.covered, s.items.total)}) | ${s.lessons.complete} / ${s.lessons.draft} / ${s.lessons.missing} | ${s.assets.diagrams} | ${s.assets.exercises} | ${s.assets.quizzes} | ${s.assets.codeBlocks} (${s.assets.codeVerified}) | ${s.references.verified} / ${s.references.awaiting} | ${s.lint.errors} |`);
}
md.push('');
const problems = lessonRows.filter((r) => r.status !== 'missing' && (r.errors.length || r.warnings.length));
if (problems.length) {
  md.push('## Lessons with linter findings', '');
  for (const r of problems) {
    md.push(`- \`${r.id}\` (${r.status}): ${r.errors.length} error(s), ${r.warnings.length} warning(s)`);
    for (const e of r.errors.slice(0, 5)) md.push(`  - error: ${e}`);
  }
  md.push('');
}
if (errors.length) {
  md.push('## Structural errors', '');
  for (const e of errors) md.push(`- ${e}`);
  md.push('');
}
writeFileSync('coverage/report.md', md.join('\n'));

// ---- traceability.md
const tr = ['# Traceability matrix', '', 'Every syllabus record → its primary lesson → status. Generated by `scripts/check-coverage.mjs`.', ''];
for (const st of plan.stages) {
  tr.push(`## Stage ${st.number} — ${st.title}`, '', '| Item | Text | Lesson | Status |', '|---|---|---|---|');
  for (const it of syllabus.items.filter((i) => i.stage === st.number)) {
    const lid = owner.get(it.id) ?? '—';
    const row = rowById.get(lid);
    const status = !row ? 'unassigned' : row.counted ? 'covered' : row.status === 'missing' ? 'not yet written' : row.status;
    const text = it.text.replace(/\|/g, '\\|').replace(/\n/g, ' ');
    tr.push(`| ${it.id} | ${text}${it.awareness ? ' *(awareness)*' : ''} | \`${lid}\` | ${status} |`);
  }
  tr.push('');
}
writeFileSync('coverage/traceability.md', tr.join('\n'));

if (!quiet) {
  console.log(`coverage: ${coveredAll}/${total} items covered (${pct(coveredAll, total)}); lessons ${report.overall.lessonsComplete} complete, ${report.overall.lessonsDraft} draft, ${plan.lessons.length} planned`);
  for (const s of stages) console.log(`  Stage ${s.stage}: ${s.items.covered}/${s.items.total} items, ${s.lessons.complete}/${s.lessons.planned} lessons complete${s.provisional ? ' (provisional plan)' : ''}`);
  console.log('  wrote coverage/coverage.json, coverage/report.md, coverage/traceability.md');
}
if (errors.length) {
  console.error('\nCOVERAGE ERRORS:\n  ' + errors.join('\n  '));
  process.exit(1);
}
if (strict && coveredAll < total) {
  console.error(`\ncoverage --strict: ${total - coveredAll} syllabus items are not covered by a complete lesson`);
  process.exit(1);
}
