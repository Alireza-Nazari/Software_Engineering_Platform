// Builds the academy glossary from every lesson's glossary.yaml with the same model the site
// uses (src/lib/glossary), validates it and writes src/generated/discover/glossary.json
// (gitignored) for tooling and audits (SPEC Phase 5 "glossary completeness").
//   node scripts/build-glossary.mjs            report issues, write the JSON
//   --quiet                                    only errors
//   --strict                                   warnings fail too
//   --json                                     print the entries to stdout instead of writing
// Errors (exit 1): empty terms. Warnings: duplicate definitions, dangling see-also, alias
// collisions. The /glossary/ page itself is built by Astro from the content collections.
// Owner: discover.
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildGlossary, plainText } from '../src/lib/glossary/index.ts';
import { lessonHref, loadDiscoverContent, printIssues } from '../src/lib/graph/node-content.mjs';

const args = process.argv.slice(2);
const quiet = args.includes('--quiet');
const strict = args.includes('--strict');
const asJson = args.includes('--json');

const { lessonsById, orderIndex, written } = loadDiscoverContent();
const ref = (w) => {
  const l = lessonsById.get(w.id);
  if (!l) return null;
  return { lessonId: w.id, code: l.code, title: w.fm.title ?? l.title, stage: l.stage, href: lessonHref(l), order: orderIndex.get(w.id) ?? 0 };
};
const issues = [];
for (const w of written) if (!lessonsById.has(w.id)) issues.push({ level: 'warning', message: `${w.dir}: lesson ${w.id} is not in the plan; its glossary is skipped` });

const sources = written.flatMap((w) => {
  const lesson = ref(w);
  return lesson && w.glossary.length ? [{ lesson, terms: w.glossary }] : [];
});
const bodies = written.flatMap((w) => {
  const lesson = ref(w);
  return lesson ? [{ lesson, text: plainText(w.body) }] : [];
});
const { entries, issues: gIssues } = buildGlossary(sources, bodies);
issues.push(...gIssues);

if (asJson) {
  console.log(JSON.stringify(entries, null, 2));
} else {
  mkdirSync('src/generated/discover', { recursive: true });
  writeFileSync('src/generated/discover/glossary.json', JSON.stringify({ generated: new Date().toISOString(), entries }, null, 2));
}
const { errors, warnings } = printIssues('glossary', issues, quiet);
if (!quiet) console.log(`glossary: ${entries.length} term(s) from ${sources.length} lesson(s), ${errors} error(s), ${warnings} warning(s)`);
process.exit(errors > 0 || (strict && warnings > 0) ? 1 : 0);
