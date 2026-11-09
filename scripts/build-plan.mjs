// Builds coverage/plan.json: every syllabus record -> exactly one primary lesson.
// Hand-designed stage plans live in coverage/plan/stage-N.yaml; stages without one
// get a provisional plan generated from the syllabus bullets (one lesson per bullet,
// long bullets chunked), refined by hand when the stage is written.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import YAML from 'yaml';
import { slugify } from './lib/syllabus.mjs';

const syl = JSON.parse(readFileSync('coverage/syllabus.json', 'utf8'));
const byId = new Map(syl.items.map((i) => [i.id, i]));

export const STAGE_DIRS = {
  0: '0-environment', 1: '1-python', 2: '2-dsa', 3: '3-systems', 4: '4-databases',
  5: '5-backend', 6: '6-design', 7: '7-infrastructure', 8: '8-distributed', 9: '9-practice',
};
const STAGE_TITLES = {
  0: 'Environment and Tooling', 1: 'The Python Language, Complete', 2: 'Data Structures and Algorithms',
  3: 'Computer Systems, Operating Systems and Networking', 4: 'Databases and Data Stores',
  5: 'Backend, APIs, Web and Testing', 6: 'Software Design and Architecture',
  7: 'Infrastructure, DevOps, Cloud and Security', 8: 'Distributed Systems, Messaging, Microservices and System Design',
  9: 'Professional Engineering Practice',
};
const STAGE_OBJECTIVES = {
  0: 'Become comfortable with the engineering environment',
  1: 'Master Python from fundamentals to language internals',
  2: 'Understand computational thinking and algorithmic problem solving',
  3: 'Understand how computers, operating systems, memory and networks work',
  4: 'Master data modeling, SQL, database internals and different storage systems',
  5: 'Build complete backend and full-stack applications',
  6: 'Learn professional software design, patterns and architectural thinking',
  7: 'Build, deploy, secure and operate production systems',
  8: 'Understand and architect large-scale distributed applications',
  9: 'Develop professional engineering judgment and working practices',
};

function resolveRef(ref) {
  const [id, n] = String(ref).split('#');
  const item = byId.get(id);
  if (!item) throw new Error(`Unknown syllabus id in plan: ${ref}`);
  if (n === undefined) return { id, whole: true };
  const child = item.children?.[Number(n) - 1];
  if (!child) throw new Error(`No sub-item #${n} on ${id}`);
  return { id: child, whole: false };
}

function autoStage(stage) {
  const modules = [];
  for (const m of stage.modules) {
    const lessons = [];
    const used = new Set();
    // group top-level items by bullet
    const groups = new Map();
    for (const id of m.itemIds) {
      const it = byId.get(id);
      const key = it.bullet ?? `eco-${id}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(it);
    }
    for (const items of groups.values()) {
      const label = items[0].label;
      const chunks = [];
      const size = 8;
      for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
      chunks.forEach((chunk, k) => {
        const head = (s) => s.replace(/\s*\(.*$/, '').replace(/`/g, '').replace(/:.*$/, '').trim();
        let title = label && label !== 'Ecosystem' ? label : head(chunk[0].text);
        if (label === 'Ecosystem') title = head(chunk[0].text);
        if (chunks.length > 1) title += ` (part ${k + 1})`;
        title = title.charAt(0).toUpperCase() + title.slice(1);
        let slug = slugify(title) || `lesson-${lessons.length + 1}`;
        while (used.has(slug)) slug += '-x';
        used.add(slug);
        const allAware = chunk.every((c) => c.awareness);
        lessons.push({ slug, title, items: chunk.map((c) => c.id), minutes: allAware ? 20 : 45, provisional: true });
      });
    }
    modules.push({ slug: m.slug, title: m.title, syllabusModule: m.id, lessons });
  }
  return { stage: stage.number, dir: STAGE_DIRS[stage.number], title: STAGE_TITLES[stage.number], objective: STAGE_OBJECTIVES[stage.number], modules, provisional: true };
}

const stagePlans = syl.stages.map((s) => {
  const f = `coverage/plan/stage-${s.number}.yaml`;
  return existsSync(f) ? YAML.parse(readFileSync(f, 'utf8')) : autoStage(s);
});

// ---- resolve and validate ----
const owner = new Map(); // syllabus id -> lesson id
const errors = [];
const lessons = [];
for (const sp of stagePlans) {
  sp.modules.forEach((m, mi) => {
    m.lessons.forEach((l, li) => {
      const id = `s${sp.stage}/${m.slug}/${l.slug}`;
      const explicit = [];
      for (const ref of l.items ?? []) {
        const r = resolveRef(ref);
        explicit.push(r);
      }
      lessons.push({
        id,
        code: `${sp.stage}.${String(mi + 1).padStart(2, '0')}.${String(li + 1).padStart(2, '0')}`,
        slug: l.slug,
        title: l.title,
        stage: sp.stage,
        stageDir: sp.dir,
        module: m.slug,
        moduleTitle: m.title,
        moduleIndex: mi + 1,
        order: li + 1,
        syllabusModule: m.syllabusModule,
        minutes: l.minutes ?? 40,
        origin: l.origin ?? 'roadmap',
        golden: !!l.golden,
        provisional: !!(l.provisional || sp.provisional),
        prerequisites: l.prereq ?? [],
        _explicit: explicit,
        items: [],
      });
    });
  });
}
// Pass 1: explicit assignments (sub-items and whole parents).
for (const l of lessons) {
  for (const r of l._explicit) {
    if (owner.has(r.id)) errors.push(`${r.id} assigned twice: ${owner.get(r.id)} and ${l.id}`);
    owner.set(r.id, l.id);
    l.items.push(r.id);
  }
}
// Pass 2: children of whole-listed parents follow the parent unless assigned elsewhere.
for (const l of lessons) {
  for (const r of l._explicit.filter((x) => x.whole)) {
    for (const c of byId.get(r.id).children ?? []) {
      if (!owner.has(c)) {
        owner.set(c, l.id);
        l.items.push(c);
      }
    }
  }
  delete l._explicit;
  const recs = l.items.map((id) => byId.get(id));
  l.awareness = recs.length > 0 && recs.every((r) => r.awareness);
}
const missing = syl.items.filter((i) => !owner.has(i.id)).map((i) => i.id);
if (missing.length) errors.push(`${missing.length} syllabus records have no lesson: ${missing.slice(0, 20).join(', ')}${missing.length > 20 ? ' …' : ''}`);

// Default prerequisite: previous lesson in the same module (or last lesson of previous module).
for (let i = 1; i < lessons.length; i++) {
  const l = lessons[i];
  if (l.prerequisites.length) {
    l.prerequisites = l.prerequisites.map((p) => (p.includes('/') ? p : `s${l.stage}/${l.module}/${p}`));
    continue;
  }
  if (lessons[i - 1].stage === l.stage) l.prerequisites = [lessons[i - 1].id];
}

const plan = {
  generated: new Date().toISOString().slice(0, 10),
  syllabusSha256: syl.sourceSha256,
  stages: stagePlans.map((sp) => {
    const st = syl.stages.find((s) => s.number === sp.stage);
    return {
      number: sp.stage,
      dir: sp.dir,
      title: sp.title,
      objective: sp.objective,
      syllabusTitle: st.title,
      weeks: st.weeks ?? null,
      core: st.core ?? null,
      project: st.project ?? null,
      provisional: !!sp.provisional,
      modules: sp.modules.map((m, mi) => ({
        slug: m.slug,
        title: m.title,
        index: mi + 1,
        syllabusModule: m.syllabusModule,
        lessons: m.lessons.map((l) => `s${sp.stage}/${m.slug}/${l.slug}`),
      })),
    };
  }),
  lessons,
};
// Deterministic output: keep the previous `generated` date when nothing else changed,
// so rebuilding never produces a diff (parallel teams rebuild constantly).
{
  const prev = existsSync('coverage/plan.json') ? JSON.parse(readFileSync('coverage/plan.json', 'utf8')) : null;
  if (prev) {
    const strip = (p) => JSON.stringify({ ...p, generated: '' });
    if (strip(prev) === strip(plan)) plan.generated = prev.generated;
  }
  const next = JSON.stringify(plan, null, 2);
  if (!prev || JSON.stringify(prev, null, 2) !== next) writeFileSync('coverage/plan.json', next);
}

if (!process.argv.includes('--quiet')) {
  console.log(`plan: ${lessons.length} lessons`);
  for (const s of plan.stages) {
    const n = lessons.filter((l) => l.stage === s.number).length;
    console.log(`  Stage ${s.number}: ${s.modules.length} modules, ${n} lessons${s.provisional ? ' (provisional plan)' : ''}`);
  }
}
if (errors.length) {
  console.error('PLAN ERRORS:\n  ' + errors.join('\n  '));
  process.exit(1);
}
