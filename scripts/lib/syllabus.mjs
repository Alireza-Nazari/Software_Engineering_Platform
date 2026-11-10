// Parses syllabus/concept-map.md into structured records.
// Pure function: (markdown string) -> { stages, items, ecosystem }.
// Item IDs are positional (S<stage>-M<module>-I<item>) and therefore stable
// for as long as the syllabus text keeps its order.

const STAGE_RE = /^## Stage (\d+) — (.+)$/;
const MODULE_RE = /^\*\*(.+?)\*\*(.*)$/;
const AWARE_RE = /\*\(awareness[^)]*\)\*/i;

/** Split on top-level commas/semicolons (ignoring those inside (), [], backticks). */
export function splitTopLevel(text) {
  const parts = [];
  let depth = 0;
  let inTick = false;
  let buf = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '`') inTick = !inTick;
    if (!inTick) {
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
      else if ((ch === ',' || ch === ';') && depth === 0) {
        parts.push(buf);
        buf = '';
        continue;
      }
    }
    buf += ch;
  }
  parts.push(buf);
  return parts
    .map((p) => p.trim().replace(/^and\s+/, '').replace(/\.$/, '').trim())
    .filter(Boolean);
}

/** Find a top-level "Label:" prefix (colon outside parens/backticks), return [label, rest]. */
export function splitLabel(text) {
  let depth = 0;
  let inTick = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '`') inTick = !inTick;
    if (inTick) continue;
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (ch === ':' && depth === 0 && text[i + 1] === ' ') {
      const label = text.slice(0, i).trim();
      // Labels are short headings ("Types", "Shell (bash/zsh)"), not sentences.
      if (label.length <= 70 && !label.includes(',')) return [label, text.slice(i + 1).trim()];
      return [null, text];
    }
  }
  return [null, text];
}

export function slugify(s) {
  return s
    .toLowerCase()
    .replace(/\*\(.*?\)\*/g, '')
    .replace(/[`*]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
}

const clean = (s) => s.replace(/\s+/g, ' ').trim();
/** Remove markdown bold/italic markers, but never inside `code` spans. */
export function stripEmphasis(s) {
  return s
    .split(/(`[^`]*`)/)
    .map((seg) => (seg.startsWith('`') ? seg : seg.replace(/\*\*/g, '')))
    .join('');
}
/** "head (a, b, c)" -> { head, parts } when the parenthetical lists >= 3 things. */
export function explodeParenthetical(text) {
  const m = text.match(/^(.*?)\s*\((.+)\)\s*(.*)$/);
  if (!m) return null;
  const [, head, inner, tail] = m;
  if (!head || head.length > 80) return null;
  const parts = splitTopLevel(inner.replace(/^operations:\s*/, ''));
  if (parts.length < 3) return null;
  return { head: clean(head + (tail ? ' ' + tail : '')), parts };
}
const pad = (n, w) => String(n).padStart(w, '0');

export function parseSyllabus(md) {
  const lines = md.split('\n');
  const stages = [];
  const items = [];
  let stage = null;
  let module = null;
  let section = 'preamble';
  const ecosystem = [];
  const schedule = [];

  const newModule = (title, awarenessAll, note = '') => {
    const idx = stage.modules.length + 1;
    module = {
      id: `S${stage.number}-M${pad(idx, 2)}`,
      index: idx,
      title: clean(title.replace(AWARE_RE, '')),
      slug: slugify(title),
      awareness: awarenessAll,
      note: clean(note),
      itemIds: [],
    };
    stage.modules.push(module);
  };

  const addItem = (text, ctx) => {
    const n = module.itemIds.length + 1;
    const id = `${module.id}-I${pad(n, 3)}`;
    // Inherited awareness (module/label) applies to the whole item. A marker inside the item's own
    // text marks the whole item only when it sits outside the exploded sub-items; a marker on one
    // sub-item marks just that sub-item.
    const inherited = module.awareness || ctx.labelAware;
    const exRaw = explodeParenthetical(clean(stripEmphasis(text)));
    const TRAILING_AWARE_RE = /\*\(awareness[^)]*\)\*\s*$/i;
    const body = text.replace(TRAILING_AWARE_RE, '');
    const markerOutsideParts = exRaw
      ? TRAILING_AWARE_RE.test(text) ||
        AWARE_RE.test(body.slice(0, body.indexOf('('))) ||
        AWARE_RE.test(body.slice(body.lastIndexOf(')') + 1))
      : AWARE_RE.test(text);
    const awareness = inherited || markerOutsideParts;
    const rec = {
      id,
      stage: stage.number,
      module: module.id,
      label: ctx.label ? clean(stripEmphasis(ctx.label.replace(AWARE_RE, ''))) : null,
      text: clean(stripEmphasis(text.replace(AWARE_RE, ''))).replace(/\s+—\s*$/, ''),
      raw: clean(text),
      awareness,
      bullet: ctx.bullet,
      line: ctx.line,
    };
    const ex = explodeParenthetical(rec.text);
    const rawParts = exRaw && exRaw.parts.length === ex?.parts.length ? exRaw.parts : [];
    if (ex) {
      rec.children = ex.parts.map((p, k) => {
        const cid = `${id}-${pad(k + 1, 2)}`;
        items.push({
          id: cid,
          stage: stage.number,
          module: module.id,
          parent: id,
          label: rec.label,
          text: `${ex.head}: ${clean(p.replace(AWARE_RE, ''))}`,
          raw: p,
          awareness: awareness || AWARE_RE.test(rawParts[k] ?? p),
          bullet: ctx.bullet,
          line: ctx.line,
        });
        return cid;
      });
    }
    items.splice(items.length - (rec.children?.length ?? 0), 0, rec);
    module.itemIds.push(id);
  };

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    if (line.startsWith('## ')) {
      const m = line.match(STAGE_RE);
      if (m) {
        stage = { number: Number(m[1]), title: clean(m[2]), modules: [], line: li + 1 };
        stages.push(stage);
        module = null;
        section = 'stage';
      } else if (line.startsWith('## Python ecosystem')) {
        section = 'ecosystem';
        stage = null;
      } else if (line.startsWith('## Order and project')) {
        section = 'schedule';
        stage = null;
      } else {
        section = 'other';
        stage = null;
      }
      continue;
    }

    if (section === 'ecosystem' && line.startsWith('|') && !line.includes('---') && !line.startsWith('| Category')) {
      const cells = line.split('|').slice(1, -1).map((c) => clean(c));
      ecosystem.push({ category: cells[0], primary: splitTopLevel(cells[1]), alternatives: splitTopLevel(cells[2]) });
      continue;
    }
    if (section === 'schedule' && line.startsWith('|') && !line.includes('---') && !line.startsWith('| Stage')) {
      const cells = line.split('|').slice(1, -1).map((c) => clean(c));
      schedule.push({ stage: Number(cells[0]), weeks: cells[1], core: cells[2], project: cells[3] });
      continue;
    }
    if (section !== 'stage' || !stage) continue;

    const mm = line.match(MODULE_RE);
    if (mm && !line.startsWith('- ')) {
      newModule(mm[1], AWARE_RE.test(mm[2]), mm[2]);
      continue;
    }

    if (line.startsWith('- ')) {
      let body = line.slice(2).trim();
      // Stage 9 style: "- **Module title**: items"
      const inline = body.match(/^\*\*(.+?)\*\*:?\s*(.*)$/);
      if (inline) {
        newModule(inline[1], false);
        body = inline[2];
      }
      if (!module) newModule(stage.title, false);
      const bulletIdx = li + 1;
      const [label, rest] = splitLabel(body);
      const ctx = { label, labelAware: label ? AWARE_RE.test(label) : false, bullet: bulletIdx, line: li + 1 };
      for (let part of splitTopLevel(rest)) {
        // Sub-labels like "*Creational*: Factory Method"
        const sub = part.match(/^\*([A-Za-z ]+)\*:\s*(.+)$/);
        if (sub) {
          ctx.label = `${label ?? ''}${label ? ' — ' : ''}${sub[1]}`;
          part = sub[2];
        }
        addItem(part, ctx);
      }
    }
  }

  // Ecosystem table becomes a Stage 9 module so it is tracked like everything else.
  const s9 = stages.find((s) => s.number === 9);
  if (s9 && ecosystem.length) {
    stage = s9;
    newModule('Python ecosystem: tools and libraries by category', false);
    for (const row of ecosystem) {
      addItem(`${row.category}: primary ${row.primary.join(', ')}; alternatives ${row.alternatives.join(', ')}`, {
        label: 'Ecosystem',
        labelAware: false,
        bullet: null,
        line: null,
      });
    }
  }

  for (const s of stages) {
    const sch = schedule.find((x) => x.stage === s.number);
    if (sch) Object.assign(s, { weeks: sch.weeks, core: sch.core, project: sch.project });
  }

  return { stages, items, ecosystem, schedule };
}
