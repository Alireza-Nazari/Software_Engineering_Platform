import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parseSyllabus } from './lib/syllabus.mjs';

const md = readFileSync('syllabus/concept-map.md', 'utf8');
const parsed = parseSyllabus(md);
const out = {
  source: 'syllabus/concept-map.md',
  sourceSha256: createHash('sha256').update(md).digest('hex'),
  counts: {
    stages: parsed.stages.length,
    modules: parsed.stages.reduce((a, s) => a + s.modules.length, 0),
    items: parsed.items.length,
    awareness: parsed.items.filter((i) => i.awareness).length,
  },
  stages: parsed.stages,
  items: parsed.items,
  ecosystem: parsed.ecosystem,
};
mkdirSync('coverage', { recursive: true });
writeFileSync('coverage/syllabus.json', JSON.stringify(out, null, 2));
if (!process.argv.includes('--quiet')) {
  console.log(`syllabus: ${out.counts.stages} stages, ${out.counts.modules} modules, ${out.counts.items} items (${out.counts.awareness} awareness)`);
  for (const s of parsed.stages) {
    const n = parsed.items.filter((i) => i.stage === s.number).length;
    console.log(`  Stage ${s.number} ${s.title}: ${s.modules.length} modules, ${n} items`);
  }
}
