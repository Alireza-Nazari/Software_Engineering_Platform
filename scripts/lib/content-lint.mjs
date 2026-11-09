// Content linter core, shared by scripts/lint-content.mjs and scripts/check-coverage.mjs.
// Validates every lesson folder content/stages/<stageDir>/<module>/<lesson>/ against:
//   - front matter schema (SPEC 4.1)            src/lib/content/schema.ts
//   - the 17-section template, in order (4.2)   src/lib/content/template.ts
//   - data files: quiz.yaml, flashcards.yaml, exercises.yaml, glossary.yaml (4.3)
//   - the plan (id/code/stage/module/order/syllabus items must match coverage/plan.json)
//   - minimum counts for `status: complete` (Part 17) and forbidden content (Part 18)
//   - forward references (Part 5)
// Drafts get the same checks, but count/quality problems are warnings instead of errors.
// Owner: foundation.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import matter from 'gray-matter';
import YAML from 'yaml';
import {
  lessonFrontmatterSchema,
  quizFileSchema,
  flashcardsFileSchema,
  exercisesFileSchema,
  glossaryFileSchema,
  stageOverviewSchema,
  examFileSchema,
} from '../../src/lib/content/schema.ts';
import { templateFor, MINIMUMS } from '../../src/lib/content/template.ts';
import { STAGE_DIRS } from '../../src/lib/content/paths.ts';

export const CONTENT_DIR = process.env.SEA_CONTENT_DIR ?? 'content/stages';

const DATA_FILES = {
  'quiz.yaml': quizFileSchema,
  'flashcards.yaml': flashcardsFileSchema,
  'exercises.yaml': exercisesFileSchema,
  'glossary.yaml': glossaryFileSchema,
};
const KNOWN_FILES = new Set(['index.mdx', ...Object.keys(DATA_FILES)]);

function issues(err) {
  return err.issues.map((i) => `${i.path.length ? i.path.join('.') + ': ' : ''}${i.message}`);
}

/** Lines of the MDX body outside fenced code blocks, plus the fences themselves. */
export function scanBody(body) {
  const lines = body.split('\n');
  const headings = []; // { level, text, line }
  const fences = []; // { lang, meta, code }
  const prose = [];
  let inFence = null;
  let buf = [];
  lines.forEach((line, i) => {
    const fence = /^(\s*)(`{3,}|~{3,})(.*)$/.exec(line);
    if (inFence) {
      if (fence && fence[2].startsWith(inFence.marker[0]) && fence[2].length >= inFence.marker.length && !fence[3].trim()) {
        fences.push({ lang: inFence.lang, meta: inFence.meta, code: buf.join('\n'), line: inFence.line });
        inFence = null;
        buf = [];
      } else buf.push(line);
      return;
    }
    if (fence) {
      const [lang = '', ...meta] = fence[3].trim().split(/\s+/);
      inFence = { marker: fence[2], lang: lang.toLowerCase(), meta: meta.join(' '), line: i + 1 };
      return;
    }
    const h = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (h) headings.push({ level: h[1].length, text: h[2].trim(), line: i + 1 });
    prose.push(line);
  });
  if (inFence) fences.push({ lang: inFence.lang, meta: inFence.meta, code: buf.join('\n'), line: inFence.line, unclosed: true });
  return { headings, fences, prose: prose.join('\n') };
}

function countWords(prose) {
  const text = prose
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/^import .*$/gm, '')
    .replace(/[#>*_`|\-[\]()]/g, ' ');
  return text.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
}

function readYaml(file, schema, errors) {
  try {
    const raw = YAML.parse(readFileSync(file, 'utf8')) ?? {};
    const r = schema.safeParse(raw);
    if (!r.success) {
      errors.push(...issues(r.error).map((m) => `${file.split('/').pop()}: ${m}`));
      return null;
    }
    return r.data;
  } catch (e) {
    errors.push(`${file.split('/').pop()}: invalid YAML (${e.message.split('\n')[0]})`);
    return null;
  }
}

/** Every lesson folder: { dir, rel, stageDir, module, slug }. */
export function findLessonDirs(root = CONTENT_DIR) {
  const out = [];
  if (!existsSync(root)) return out;
  for (const stageDir of readdirSync(root).sort()) {
    const sp = join(root, stageDir);
    if (!statSync(sp).isDirectory()) continue;
    for (const mod of readdirSync(sp).sort()) {
      const mp = join(sp, mod);
      if (!statSync(mp).isDirectory()) continue;
      for (const slug of readdirSync(mp).sort()) {
        const lp = join(mp, slug);
        if (!statSync(lp).isDirectory()) continue;
        out.push({ dir: lp, rel: relative(root, lp), stageDir, module: mod, slug });
      }
    }
  }
  return out;
}

/**
 * Lints one lesson folder.
 * @param {{dir:string, rel:string, stageDir:string, module:string, slug:string}} loc
 * @param {{ lessonsById: Map<string, any>, orderIndex: Map<string, number> }} ctx
 */
export function lintLesson(loc, ctx) {
  const errors = [];
  const warnings = [];
  const stats = { words: 0, diagrams: 0, codeBlocks: 0, runnable: 0, exercises: 0, quiz: 0, keyPoints: 0, cards: 0, references: 0, referencesVerified: 0, glossary: 0 };
  const id = `s${loc.stageDir.split('-')[0]}/${loc.module}/${loc.slug}`;
  const result = { id, path: loc.rel, status: 'missing', awareness: false, errors, warnings, stats, items: [] };

  for (const f of readdirSync(loc.dir)) {
    if (!KNOWN_FILES.has(f) && !/\.(py|sql|ts|svg|png|jpg|jpeg|webp|json|csv|txt)$/.test(f) && !statSync(join(loc.dir, f)).isDirectory()) {
      warnings.push(`unexpected file "${f}" (allowed: ${[...KNOWN_FILES].join(', ')}, plus assets)`);
    }
  }
  const mdxPath = join(loc.dir, 'index.mdx');
  if (!existsSync(mdxPath)) {
    errors.push('missing index.mdx (data files without a lesson are not allowed)');
    return result;
  }
  if (!/^\d-[a-z0-9-]+$/.test(loc.stageDir) || STAGE_DIRS[Number(loc.stageDir[0])] !== loc.stageDir) {
    errors.push(`stage folder "${loc.stageDir}" must be one of ${Object.values(STAGE_DIRS).join(', ')}`);
  }

  // ---- front matter
  let parsed;
  try {
    parsed = matter(readFileSync(mdxPath, 'utf8'));
  } catch (e) {
    errors.push(`front matter is not valid YAML: ${e.message.split('\n')[0]}`);
    return result;
  }
  const fmRes = lessonFrontmatterSchema.safeParse(parsed.data);
  if (!fmRes.success) {
    errors.push(...issues(fmRes.error).map((m) => `front matter: ${m}`));
    return result;
  }
  const fm = fmRes.data;
  const complete = fm.status === 'complete';
  result.status = fm.status;
  result.awareness = fm.awareness;
  result.items = fm.syllabusItems;
  /** Quality problems: errors when complete, warnings in drafts. */
  const quality = (msg) => (complete ? errors : warnings).push(msg);

  // ---- plan consistency
  const planLesson = ctx.lessonsById.get(fm.id);
  if (fm.id !== id) errors.push(`front matter id "${fm.id}" does not match its folder (expected "${id}")`);
  if (!planLesson) {
    errors.push(`lesson "${fm.id}" is not in coverage/plan.json — add it to coverage/plan/stage-${fm.stage}.yaml first`);
  } else {
    for (const [k, v] of [['code', planLesson.code], ['stage', planLesson.stage], ['module', planLesson.module], ['slug', planLesson.slug], ['order', planLesson.order]]) {
      if (fm[k] !== v) errors.push(`front matter ${k} is ${JSON.stringify(fm[k])}, plan says ${JSON.stringify(v)}`);
    }
    if (fm.awareness !== planLesson.awareness) warnings.push(`front matter awareness=${fm.awareness} but the plan computes ${planLesson.awareness}`);
    const planned = new Set(planLesson.items);
    const extra = fm.syllabusItems.filter((x) => !planned.has(x));
    if (extra.length) errors.push(`syllabusItems not assigned to this lesson in the plan: ${extra.join(', ')}`);
    const declared = new Set(fm.syllabusItems);
    const uncovered = planLesson.items.filter((x) => !declared.has(x));
    if (uncovered.length) quality(`syllabusItems is missing ${uncovered.length} planned item(s): ${uncovered.slice(0, 8).join(', ')}${uncovered.length > 8 ? ' …' : ''}`);
    const myIndex = ctx.orderIndex.get(fm.id);
    const forward = new Set([...fm.forwardRefs, ...fm.usedLater]);
    for (const p of fm.prerequisites) {
      if (!ctx.lessonsById.has(p)) errors.push(`prerequisite "${p}" is not a planned lesson`);
      else if ((ctx.orderIndex.get(p) ?? 0) > (myIndex ?? 0)) errors.push(`prerequisite "${p}" comes later in the curriculum`);
    }
    for (const r of [...fm.related, ...fm.usedLater, ...fm.forwardRefs]) {
      if (!ctx.lessonsById.has(r)) errors.push(`linked lesson "${r}" is not a planned lesson`);
    }
    // Links in the body to later lessons must be declared.
    const linkRe = /\/learn\/(\d-[a-z0-9-]+)\/([a-z0-9-]+)\/([a-z0-9-]+)\/?/g;
    let m;
    while ((m = linkRe.exec(parsed.content))) {
      const target = `s${m[1][0]}/${m[2]}/${m[3]}`;
      if (!ctx.lessonsById.has(target)) {
        errors.push(`body links to unknown lesson ${target}`);
        continue;
      }
      if ((ctx.orderIndex.get(target) ?? 0) > (myIndex ?? 0) && !forward.has(target)) {
        quality(`forward reference to later lesson ${target}: define it in one line and list it in forwardRefs or usedLater`);
      }
    }
  }
  stats.references = fm.references.length;
  stats.referencesVerified = fm.references.filter((r) => r.verified).length;

  // ---- body structure
  const { headings, fences, prose } = scanBody(parsed.content);
  for (const f of fences) if (f.unclosed) errors.push(`unclosed code fence at body line ${f.line}`);
  const tpl = templateFor(fm.awareness);
  const h2 = headings.filter((h) => h.level === 2);
  const matchSection = (text) => tpl.find((s) => [s.heading, ...(s.aliases ?? [])].some((h) => h.toLowerCase() === text.toLowerCase()));
  let last = 0;
  const seen = new Map();
  for (const h of h2) {
    const s = matchSection(h.text);
    if (!s) continue; // extra H2s are allowed between template sections? No: report as warning
    if (s.auto) errors.push(`"## ${h.text}" is rendered automatically from front matter; remove it`);
    if (s.n < last) errors.push(`section "${s.heading}" is out of order (template order: ${tpl.map((x) => x.n).join(', ')})`);
    last = Math.max(last, s.n);
    if (seen.has(s.key)) errors.push(`section "${s.heading}" appears twice`);
    seen.set(s.key, h.line);
  }
  for (const h of h2) if (!matchSection(h.text)) warnings.push(`H2 "${h.text}" is not a template section; use H3 inside a section instead`);
  const missing = tpl.filter((s) => !s.auto && !seen.has(s.key));
  if (missing.length) quality(`missing section(s): ${missing.map((s) => `"## ${s.heading}"`).join(', ')}`);

  // Required components inside their section.
  const bodyLines = parsed.content.split('\n');
  for (const s of tpl) {
    if (!s.requires || !seen.has(s.key)) continue;
    const start = seen.get(s.key);
    const nextLines = h2.map((h) => h.line).filter((l) => l > start);
    const end = nextLines.length ? Math.min(...nextLines) : bodyLines.length + 1;
    const chunk = bodyLines.slice(start, end - 1).join('\n');
    for (const c of s.requires) if (!new RegExp(`<${c}[\\s/>]`).test(chunk)) quality(`section "${s.heading}" must contain <${c} />`);
  }

  // ---- counts
  stats.words = countWords(prose);
  const mermaid = fences.filter((f) => f.lang === 'mermaid').length;
  const tagCount = (name) => (prose.match(new RegExp(`<${name}[\\s/>]`, 'g')) ?? []).length;
  stats.diagrams = mermaid + tagCount('Figure') + tagCount('Mermaid') + tagCount('Explorer') + tagCount('PyViz');
  const codeFences = fences.filter((f) => f.lang && !['mermaid', 'output', 'text', 'txt'].includes(f.lang));
  stats.codeBlocks = codeFences.length + tagCount('CodeBlock') + tagCount('RunnableCell');
  stats.runnable = fences.filter((f) => /\brun\b/.test(f.meta)).length + tagCount('RunnableCell');
  for (const f of fences.filter((x) => x.lang === 'mermaid')) {
    if (!/\balt=/.test(f.meta)) quality(`mermaid diagram at body line ${f.line} needs alt="…" (and caption="…" unless inside <Figure>)`);
  }

  // ---- data files
  const dataErrors = [];
  const quiz = existsSync(join(loc.dir, 'quiz.yaml')) ? readYaml(join(loc.dir, 'quiz.yaml'), quizFileSchema, dataErrors) : null;
  const cards = existsSync(join(loc.dir, 'flashcards.yaml')) ? readYaml(join(loc.dir, 'flashcards.yaml'), flashcardsFileSchema, dataErrors) : null;
  const ex = existsSync(join(loc.dir, 'exercises.yaml')) ? readYaml(join(loc.dir, 'exercises.yaml'), exercisesFileSchema, dataErrors) : null;
  const gl = existsSync(join(loc.dir, 'glossary.yaml')) ? readYaml(join(loc.dir, 'glossary.yaml'), glossaryFileSchema, dataErrors) : null;
  errors.push(...dataErrors);
  stats.quiz = quiz?.questions.length ?? 0;
  stats.keyPoints = cards?.keyPoints.length ?? 0;
  stats.cards = (cards?.keyPoints.length ?? 0) + (cards?.cards.length ?? 0);
  stats.exercises = ex?.exercises.length ?? 0;
  stats.glossary = gl?.terms.length ?? 0;
  const dup = (arr) => arr.filter((x, i) => arr.indexOf(x) !== i);
  if (quiz) for (const d of dup(quiz.questions.map((q) => q.id))) errors.push(`quiz.yaml: duplicate question id "${d}"`);
  if (cards) for (const d of dup([...cards.keyPoints.map((k) => k.id), ...cards.cards.map((c) => c.id)])) errors.push(`flashcards.yaml: duplicate card id "${d}"`);
  if (ex) for (const d of dup(ex.exercises.map((e) => e.id))) errors.push(`exercises.yaml: duplicate exercise id "${d}"`);

  const min = fm.awareness ? MINIMUMS.awareness : MINIMUMS.full;
  if (stats.words < min.words) quality(`${stats.words} words; at least ${min.words} required`);
  if (stats.diagrams < min.diagrams) quality(`no diagram (need at least ${min.diagrams})`);
  if (stats.codeBlocks < min.codeBlocks) quality(`no code example (need at least ${min.codeBlocks})`);
  if (stats.exercises < min.exercises) quality(`${stats.exercises} exercises in exercises.yaml; at least ${min.exercises} required`);
  if (stats.exercises > min.maxExercises) warnings.push(`${stats.exercises} exercises; the template asks for at most ${min.maxExercises}`);
  if (stats.quiz < min.quiz) quality(`${stats.quiz} quiz questions in quiz.yaml; at least ${min.quiz} required`);
  if (stats.quiz > min.maxQuiz) warnings.push(`${stats.quiz} quiz questions; the template asks for at most ${min.maxQuiz}`);
  if (stats.keyPoints < min.keyPoints) quality(`${stats.keyPoints} key points in flashcards.yaml; at least ${min.keyPoints} required`);
  if (stats.references < min.references) quality(`${stats.references} references; at least ${min.references} required`);
  if (fm.objectives.length < min.objectives) quality(`${fm.objectives.length} objectives; at least ${min.objectives} required`);
  const masteryCount = Object.values(fm.mastery ?? {}).reduce((a, v) => a + (v?.length ?? 0), 0);
  if (!fm.awareness && masteryCount === 0) quality('front matter mastery has no measurable outcomes');
  if (ex && !fm.awareness) {
    const kinds = new Set(ex.exercises.map((e) => e.kind));
    if (stats.exercises >= 3 && !kinds.has('design')) quality('exercises need one open design question (kind: design) with a model answer');
  }

  // ---- forbidden content in complete lessons (Part 18)
  if (/\b(TODO|TBD|FIXME|XXX|lorem ipsum)\b/i.test(prose)) quality('placeholder text (TODO/TBD/FIXME/lorem) in prose');
  if (/^\s*(\.\.\.|…)\s*$/m.test(prose)) quality('a line containing only "..." in prose');
  for (const f of codeFences) {
    if (/^\s*(#|\/\/|--)\s*\.\.\.\s*$/m.test(f.code)) quality(`code block at body line ${f.line} elides code with "..." — code must be complete`);
    if (/\b(TODO|FIXME)\b/.test(f.code)) quality(`code block at body line ${f.line} contains TODO/FIXME`);
  }
  if (/in this lesson,? we will/i.test(prose)) warnings.push('style: avoid "in this lesson we will" (SPEC Part 5)');
  if (/\bobviously\b/i.test(prose)) warnings.push('style: avoid "obviously" (SPEC Part 5)');

  return result;
}

/** Stage-level files: content/stages/<stageDir>/stage.mdx and exam*.yaml. */
export function lintStageFiles(root = CONTENT_DIR) {
  const errors = [];
  if (!existsSync(root)) return errors;
  for (const stageDir of readdirSync(root)) {
    const sp = join(root, stageDir);
    if (!statSync(sp).isDirectory()) continue;
    const st = join(sp, 'stage.mdx');
    if (existsSync(st)) {
      try {
        const r = stageOverviewSchema.safeParse(matter(readFileSync(st, 'utf8')).data);
        if (!r.success) errors.push(...issues(r.error).map((m) => `${stageDir}/stage.mdx: ${m}`));
      } catch (e) {
        errors.push(`${stageDir}/stage.mdx: ${e.message.split('\n')[0]}`);
      }
    }
    for (const f of readdirSync(sp).filter((x) => /^exam.*\.yaml$/.test(x))) {
      const errs = [];
      readYaml(join(sp, f), examFileSchema, errs);
      errors.push(...errs.map((m) => `${stageDir}/${m}`));
    }
  }
  return errors;
}

/** Loads coverage/plan.json into lookup maps. */
export function loadPlan(path = 'coverage/plan.json') {
  if (!existsSync(path)) throw new Error('coverage/plan.json is missing — run `npm run syllabus` first');
  const plan = JSON.parse(readFileSync(path, 'utf8'));
  const lessonsById = new Map(plan.lessons.map((l) => [l.id, l]));
  const orderIndex = new Map(plan.lessons.map((l, i) => [l.id, i]));
  return { plan, lessonsById, orderIndex };
}

/** Lints the whole content tree. */
export function lintAll(root = CONTENT_DIR) {
  const ctx = loadPlan();
  const lessons = findLessonDirs(root).map((loc) => lintLesson(loc, ctx));
  const stageErrors = lintStageFiles(root);
  return { ctx, lessons, stageErrors };
}
