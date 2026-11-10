// NODE-ONLY (never import from the site). Shared loader for the discover scripts (build-glossary, build-graph): reads the plan and every
// written lesson (front matter, body, glossary.yaml) straight from disk, without Astro.
// Owner: discover.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';
import YAML from 'yaml';
import { CONTENT_DIR, findLessonDirs, loadPlan } from '../../../scripts/lib/content-lint.mjs';

export function lessonHref(l) {
  return `/learn/${l.stageDir}/${l.module}/${l.slug}/`;
}

/** { plan, lessonsById, orderIndex, written: [{ id, fm, body, glossary, dir }] } */
export function loadDiscoverContent(root = CONTENT_DIR) {
  const { plan, lessonsById, orderIndex } = loadPlan();
  const written = [];
  for (const loc of findLessonDirs(root)) {
    const mdx = join(loc.dir, 'index.mdx');
    if (!existsSync(mdx)) continue;
    const { data: fm, content: body } = matter(readFileSync(mdx, 'utf8'));
    const id = fm.id ?? `s${loc.stageDir.split('-')[0]}/${loc.module}/${loc.slug}`;
    const gPath = join(loc.dir, 'glossary.yaml');
    const glossary = existsSync(gPath) ? (YAML.parse(readFileSync(gPath, 'utf8'))?.terms ?? []) : [];
    written.push({ id, fm, body, glossary, dir: loc.dir });
  }
  return { plan, lessonsById, orderIndex, written };
}

export function printIssues(name, issues, quiet) {
  const errors = issues.filter((i) => i.level === 'error');
  const warnings = issues.filter((i) => i.level === 'warning');
  if (!quiet || errors.length) for (const i of errors) console.error(`${name}: error   ${i.message}`);
  if (!quiet) for (const i of warnings) console.warn(`${name}: warning ${i.message}`);
  return { errors: errors.length, warnings: warnings.length };
}
