// Content linter CLI. Validates every lesson under content/stages against the front matter
// schema, the 17-section template, the data-file schemas and the plan (scripts/lib/content-lint.mjs).
//   node scripts/lint-content.mjs                 all lessons
//   node scripts/lint-content.mjs 1-python/basics only paths containing this text
//   --json                                        machine-readable output
//   --strict                                      warnings fail too
// Exit 1 on any error. Runs green on an empty content set. Owner: foundation.
import { lintAll } from './lib/content-lint.mjs';

const args = process.argv.slice(2);
const json = args.includes('--json');
const strict = args.includes('--strict');
const filter = args.find((a) => !a.startsWith('--'));

const { lessons, stageErrors } = lintAll();
const selected = filter ? lessons.filter((l) => l.path.includes(filter) || l.id.includes(filter)) : lessons;
const errorCount = selected.reduce((a, l) => a + l.errors.length, 0) + stageErrors.length;
const warnCount = selected.reduce((a, l) => a + l.warnings.length, 0);

if (json) {
  console.log(JSON.stringify({ lessons: selected, stageErrors, errorCount, warnCount }, null, 2));
} else {
  const tty = process.stdout.isTTY;
  const c = (code, s) => (tty ? `\x1b[${code}m${s}\x1b[0m` : s);
  for (const l of selected) {
    if (!l.errors.length && !l.warnings.length) continue;
    console.log(`\n${c('1', l.path)} ${c('2', `(${l.id}, ${l.status})`)}`);
    for (const e of l.errors) console.log(`  ${c('31', 'error')}   ${e}`);
    for (const w of l.warnings) console.log(`  ${c('33', 'warning')} ${w}`);
  }
  for (const e of stageErrors) console.log(`  ${c('31', 'error')}   ${e}`);
  const complete = selected.filter((l) => l.status === 'complete').length;
  console.log(`\nlint-content: ${selected.length} lesson(s) (${complete} complete), ${errorCount} error(s), ${warnCount} warning(s)`);
}
process.exit(errorCount > 0 || (strict && warnCount > 0) ? 1 : 0);
