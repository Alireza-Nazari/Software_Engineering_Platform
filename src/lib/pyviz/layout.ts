/**
 * Frames-and-objects diagram layout (SPEC 6.1, 7.2). Pure geometry: DiagramModel → boxes, cells,
 * rows and arrows in SVG user units. Shared by the static <MemoryDiagram> (build time) and the
 * live visualizer, so both draw the same visual language:
 *   names live in frames on the left (the call stack, outermost on top), objects live on the
 *   heap to the right, every arrow means "refers to", accent = changed by this step, dashed
 *   box = no references left, dashed name row = a name that lives in an enclosing function.
 *
 * Two modes:
 *   wide     objects referenced only from inside other objects move one column further right.
 *   compact  (phones) a single heap column, so the drawing fits ~340 px.
 * Owner: pyviz.
 */
import type { DiagramItem, DiagramModel, DiagramObject, MemoryState } from './types';

// ---- metrics (SVG user units ≈ CSS px at natural size)
export const FONT_SIZE = 13;
/** Approximate advance of one monospace character at FONT_SIZE. */
export const CH = 7.85;
/** Approximate advance of one UI-font character in the 11.5px headers. */
const UI_CH = 6.7;
const PAD = 12;
const FRAME_HEAD = 28;
const NAME_ROW = 30;
const OBJ_HEAD = 26;
const CELL_H = 30;
const INDEX_H = 14;
const ROW_H = 28;
const MORE_H = 18;
const GAP = 14;

const textW = (s: string) => s.length * CH;
const uiW = (s: string) => s.length * UI_CH;

export type Tone = 'normal' | 'on' | 'garbage';
export const tone = (s?: MemoryState): Tone => (s === 'changed' || s === 'new' ? 'on' : s === 'garbage' ? 'garbage' : 'normal');

export interface Dot {
  x: number;
  y: number;
}
export interface LName {
  y: number;
  h: number;
  name: string;
  value?: string;
  dot?: Dot;
  tone: Tone;
  kind?: 'free' | 'return' | 'yield';
}
export interface LFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  active: boolean;
  names: LName[];
}
export interface LCell {
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  dot?: Dot;
  tone: Tone;
  index?: number;
}
export interface LRow {
  y: number;
  h: number;
  key: LCell;
  val: LCell;
  keyIsName: boolean;
  tone: Tone;
}
export interface LObject {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  type: string;
  note?: string;
  tone: Tone;
  cells: LCell[];
  rows: LRow[];
  value?: { x: number; y: number; text: string };
  more?: { x: number; y: number; text: string };
}
export interface LArrow {
  d: string;
  head: string;
  tone: Tone;
  /** Drawn from a garbage object (dashed). */
  faded: boolean;
}
export interface LLegend {
  kind: 'arrow' | 'changed' | 'garbage' | 'free';
  label: string;
  x: number;
}
export interface Layout {
  compact: boolean;
  W: number;
  H: number;
  contentH: number;
  frames: LFrame[];
  objects: LObject[];
  arrows: LArrow[];
  legend: LLegend[];
}

export interface LayoutOptions {
  compact?: boolean;
  legend?: boolean;
  /** Max width of a sequence object's cell row before wrapping. */
  maxSeqWidth?: number;
}

const itemText = (it: DiagramItem) => (typeof it === 'string' ? it : it.ref ? '' : (it.label ?? ''));
const itemRef = (it: DiagramItem) => (typeof it === 'string' ? undefined : it.ref);
const itemState = (it: DiagramItem) => (typeof it === 'string' ? undefined : it.state);

/** Column (1-based) of every object in the wide layout: 1 + shortest distance from a name. */
export function objectDepths(model: DiagramModel): Map<string, number> {
  const byId = new Map(model.objects.map((o) => [o.id, o]));
  const depth = new Map<string, number>();
  const queue: [string, number][] = [];
  for (const f of model.frames) for (const n of f.names) if (n.ref && byId.has(n.ref)) queue.push([n.ref, 1]);
  const run = () => {
    while (queue.length) {
      const [id, d] = queue.shift()!;
      if (depth.has(id)) continue;
      depth.set(id, d);
      for (const r of refsOf(byId.get(id)!)) if (byId.has(r) && !depth.has(r)) queue.push([r, d + 1]);
    }
  };
  run();
  for (const o of model.objects) {
    if (!depth.has(o.id)) {
      queue.push([o.id, 1]);
      run();
    }
  }
  return depth;
}

export function refsOf(o: DiagramObject): string[] {
  const out: string[] = [];
  for (const it of o.items ?? []) {
    const r = itemRef(it);
    if (r) out.push(r);
  }
  for (const row of o.rows ?? []) {
    for (const it of [row.key, row.val]) {
      const r = itemRef(it);
      if (r) out.push(r);
    }
  }
  return out;
}

interface Src {
  sx: number;
  sy: number;
  target: string;
  tone: Tone;
  faded: boolean;
  /** Source object (cell references), for lane spreading. */
  from?: LObject;
}

export function layoutDiagram(model: DiagramModel, opts: LayoutOptions = {}): Layout {
  const compact = !!opts.compact;
  const showLegend = opts.legend !== false;
  const maxSeqW = opts.maxSeqWidth ?? (compact ? 260 : 420);
  const COL_GAP = compact ? 44 : 64;

  // ---------------------------------------------------------------- frames
  const frameW = Math.ceil(
    Math.max(
      132,
      ...model.frames.map((f) => uiW((f.label ?? "Global frame").toUpperCase()) * 1.1 + 2 * PAD),
      ...model.frames.flatMap((f) => f.names.map((n) => textW(n.name) + (n.ref ? 24 : textW(n.value ?? '') + 28) + 2 * PAD)),
    ),
  );
  const frames: LFrame[] = [];
  let fy = 0;
  for (const f of model.frames) {
    const names: LName[] = f.names.map((n, i) => {
      const y = fy + FRAME_HEAD + i * NAME_ROW;
      return {
        y,
        h: NAME_ROW,
        name: n.name,
        ...(n.value !== undefined && !n.ref ? { value: n.value } : {}),
        ...(n.ref ? { dot: { x: frameW - PAD - 2, y: y + NAME_ROW / 2 } } : {}),
        tone: tone(n.state),
        ...(n.kind ? { kind: n.kind } : {}),
      };
    });
    const h = FRAME_HEAD + Math.max(1, f.names.length) * NAME_ROW + 6;
    frames.push({ x: 0, y: fy, w: frameW, h, label: f.label ?? 'Global frame', active: !!f.active, names });
    fy += h + GAP;
  }
  let contentH = Math.max(0, fy - GAP);

  // ---------------------------------------------------------------- object sizes
  const depth = objectDepths(model);
  const sized = model.objects.map((o) => sizeObject(o, maxSeqW));
  const maxDepth = compact ? 1 : Math.max(1, ...depth.values());

  // ---------------------------------------------------------------- placement
  const placed = new Map<string, LObject>();
  // y of the first reference to each object (to align objects with whoever points at them)
  const wantY = new Map<string, number>();
  frames.forEach((f, fi) =>
    f.names.forEach((n, ni) => {
      const ref = model.frames[fi].names[ni].ref;
      if (ref && !wantY.has(ref) && n.dot) wantY.set(ref, n.dot.y - OBJ_HEAD / 2 - 4);
    }),
  );
  let x = frameW + COL_GAP;
  let rightEdge = frameW;
  for (let d = 1; d <= maxDepth; d++) {
    let y = 0;
    let colW = 0;
    for (const s of sized) {
      const col = compact ? 1 : depth.get(s.o.id)!;
      if (col !== d) continue;
      const target = Math.max(y, Math.round(wantY.get(s.o.id) ?? 0));
      const lo = finalizeObject(s, x, target);
      placed.set(s.o.id, lo);
      // children want to sit level with the cell/row that refers to them
      for (const c of [...lo.cells, ...lo.rows.flatMap((rw) => [rw.key, rw.val])]) {
        const ref = cellRefs.get(c);
        if (c.dot && ref && !wantY.has(ref)) wantY.set(ref, c.dot.y - OBJ_HEAD / 2 - 4);
      }
      const lanes = compact ? lo.cells.filter((c) => c.dot).length + lo.rows.filter((r) => r.val.dot || r.key.dot).length : 0;
      y = target + lo.h + GAP + (lanes ? 4 + lanes * 2 : 0);
      colW = Math.max(colW, lo.w);
    }
    contentH = Math.max(contentH, y - GAP);
    if (colW > 0) {
      rightEdge = x + colW;
      x += colW + COL_GAP;
    }
  }

  // ---------------------------------------------------------------- arrows
  const srcs: Src[] = [];
  frames.forEach((f, fi) =>
    f.names.forEach((n, ni) => {
      const ref = model.frames[fi].names[ni].ref;
      if (n.dot && ref && placed.has(ref)) srcs.push({ sx: n.dot.x, sy: n.dot.y, target: ref, tone: n.tone, faded: false });
    }),
  );
  for (const lo of placed.values()) {
    const cells = [...lo.cells, ...lo.rows.flatMap((r) => [r.key, r.val])];
    for (const c of cells) {
      const ref = cellRefs.get(c);
      if (c.dot && ref && placed.has(ref)) srcs.push({ sx: c.dot.x, sy: c.dot.y, target: ref, tone: c.tone === 'on' ? 'on' : 'normal', faded: lo.tone === 'garbage', from: lo });
    }
  }
  // arrival points: spread arrivals on each side of a target so heads never overlap
  const arrivals = new Map<string, Src[]>();
  /** The target sits below its source container in the same column: route through the gutter. */
  const below = (s: Src) => {
    const t = placed.get(s.target)!;
    return !!s.from && t.x <= s.from.x + 4 && t.x + t.w > s.from.x && t.y >= s.from.y + s.from.h;
  };
  const sideOf = (s: Src) => {
    const t = placed.get(s.target)!;
    return t.x > s.sx + 20 || below(s) ? 'left' : 'right';
  };
  // Gutter routes out of one container: the leftmost cell takes the shallowest lane, the
  // outermost gutter and the lowest arrival, so the routes nest without crossing.
  const belowRank = new Map<Src, { i: number; n: number }>();
  for (const lo of placed.values()) {
    const mine = srcs.filter((s) => s.from === lo && below(s)).sort((a, b) => a.sx - b.sx);
    mine.forEach((s, i) => belowRank.set(s, { i, n: mine.length }));
  }
  for (const s of srcs) {
    const key = `${s.target}:${sideOf(s)}`;
    arrivals.set(key, [...(arrivals.get(key) ?? []), s]);
  }
  const endY = new Map<Src, number>();
  for (const [key, group] of arrivals) {
    const t = placed.get(key.split(':')[0])!;
    group.sort((a, b) => {
      const ra = belowRank.get(a);
      const rb = belowRank.get(b);
      if (ra && rb && a.from === b.from) return rb.i - ra.i;
      if (ra && !rb) return 1;
      if (rb && !ra) return -1;
      return a.sy - b.sy || a.sx - b.sx;
    });
    const top = t.y + 13;
    const span = Math.max(0, t.h - 26);
    const step = group.length > 1 ? Math.min(10, span / (group.length - 1)) : 0;
    const mid = t.y + Math.min(OBJ_HEAD / 2 + 4, t.h / 2);
    const start = group.length > 1 ? Math.max(top, mid - (step * (group.length - 1)) / 2) : mid;
    group.forEach((s, k) => endY.set(s, start + k * step));
  }
  let maxX = rightEdge;
  const loops = new Map<string, number>();
  const arrows: LArrow[] = srcs.map((s) => {
    const t = placed.get(s.target)!;
    const ty = endY.get(s)!;
    if (below(s)) {
      // Down out of the container, left into the gutter, down to the target, right into it.
      const from = s.from!;
      const { i, n } = belowRank.get(s)!;
      const lane = from.y + from.h + 8 + i * 5;
      const gx = t.x - 12 - (n - 1 - i) * 6;
      const ex = t.x - 1;
      return {
        d: `M${r(s.sx)},${r(s.sy)} V${r(lane)} H${r(gx)} V${r(ty)} H${r(ex - 7)}`,
        head: `M${r(ex)},${r(ty)} l-8,-4.5 v9 z`,
        tone: s.tone,
        faded: s.faded,
      };
    }
    if (sideOf(s) === 'left') {
      const ex = t.x - 1;
      const dx = Math.max(28, (ex - s.sx) * 0.5);
      // From a name: leave horizontally. From a cell: leave vertically (below the box when the
      // target sits lower, above when higher) so the curve never runs across neighbouring cells.
      const c1 = s.from
        ? `${r(s.sx)},${r(ty >= s.sy - 4 ? s.from.y + s.from.h + 18 : s.from.y - 18)}`
        : `${r(s.sx + dx)},${r(s.sy)}`;
      return {
        d: `M${r(s.sx)},${r(s.sy)} C${c1} ${r(ex - dx)},${r(ty)} ${r(ex - 7)},${r(ty)}`,
        head: `M${r(ex)},${r(ty)} l-8,-4.5 v9 z`,
        tone: s.tone,
        faded: s.faded,
      };
    }
    // Target is not to the right (same column, a cycle, or a back reference): loop around the
    // right side of both boxes and enter the target from its right edge.
    const k = loops.get(s.target) ?? 0;
    loops.set(s.target, k + 1);
    const ex = t.x + t.w + 1;
    const out = Math.max(ex, (s.from ? s.from.x + s.from.w : s.sx) + 0) + 26 + k * 8;
    maxX = Math.max(maxX, out + 4);
    return {
      d: `M${r(s.sx)},${r(s.sy)} C${r(out)},${r(s.sy)} ${r(out)},${r(ty)} ${r(ex + 7)},${r(ty)}`,
      head: `M${r(ex)},${r(ty)} l8,-4.5 v9 z`,
      tone: s.tone,
      faded: s.faded,
    };
  });

  // ---------------------------------------------------------------- legend
  const legend: LLegend[] = [];
  if (showLegend) {
    const has = (pred: (t: Tone) => boolean) =>
      frames.some((f) => f.names.some((n) => pred(n.tone))) ||
      [...placed.values()].some((o) => pred(o.tone) || o.cells.some((c) => pred(c.tone)) || o.rows.some((rw) => pred(rw.tone)));
    const items: Omit<LLegend, 'x'>[] = [{ kind: 'arrow', label: 'refers to' }];
    if (has((t) => t === 'on')) items.push({ kind: 'changed', label: 'changed by this step' });
    if (has((t) => t === 'garbage')) items.push({ kind: 'garbage', label: 'no references left' });
    if (frames.some((f) => f.names.some((n) => n.kind === 'free'))) items.push({ kind: 'free', label: 'from enclosing function' });
    let lx = 0;
    for (const it of items) {
      legend.push({ ...it, x: lx });
      lx += 30 + uiW(it.label) * 1.02 + 22;
    }
    maxX = Math.max(maxX, lx - 22);
  }

  const legendH = legend.length ? 34 : 0;
  return {
    compact,
    W: Math.ceil(maxX + 2),
    H: Math.ceil(contentH + legendH + 2),
    contentH,
    frames,
    objects: [...placed.values()],
    arrows,
    legend,
  };
}

const r = (n: number) => Math.round(n * 10) / 10;

// Cells do not carry their ref in the public layout (renderers do not need it); a side table
// keeps it for arrow routing.
const cellRefs = new WeakMap<LCell, string>();

interface Sized {
  o: DiagramObject;
  w: number;
  h: number;
  /** relative geometry, finalized with an offset */
  cells: (LCell & { ref?: string })[];
  rows: (LRow & { kref?: string; vref?: string })[];
  value?: { x: number; y: number; text: string };
  more?: { x: number; y: number; text: string };
}

function sizeObject(o: DiagramObject, maxSeqW: number): Sized {
  const head = `${o.type}${o.note ? `  ${o.note}` : ''}`;
  const headW = uiW(head) + 2 * PAD;
  let y = OBJ_HEAD;
  const cells: Sized['cells'] = [];
  const rows: Sized['rows'] = [];
  let w = Math.max(64, headW);
  let value: Sized['value'];
  if (o.items) {
    const indexed = !!o.indexed;
    let cx = PAD;
    let rowTop = y + (indexed ? INDEX_H : 0);
    let rowW = 0;
    o.items.forEach((it, i) => {
      const cw = Math.max(32, textW(itemText(it)) + 16);
      if (cx > PAD && cx + cw > maxSeqW) {
        rowTop += CELL_H + (indexed ? INDEX_H : 0) + 6;
        cx = PAD;
      }
      const ref = itemRef(it);
      cells.push({
        x: cx,
        y: rowTop,
        w: cw,
        h: CELL_H,
        ...(ref ? { dot: { x: cx + cw / 2, y: rowTop + CELL_H / 2 }, ref } : { text: itemText(it) }),
        tone: tone(itemState(it)),
        ...(indexed ? { index: i } : {}),
      });
      cx += cw;
      rowW = Math.max(rowW, cx);
    });
    if (!o.items.length) {
      cells.push({ x: PAD, y: rowTop, w: 44, h: CELL_H, text: '', tone: 'normal' });
      rowW = PAD + 44;
    }
    y = rowTop + CELL_H + 8;
    w = Math.max(w, rowW + PAD);
  } else if (o.rows) {
    const keyW = Math.max(36, ...o.rows.map((rw) => (itemRef(rw.key) ? 32 : textW(itemText(rw.key)) + 18)));
    const valW = Math.max(40, ...o.rows.map((rw) => (itemRef(rw.val) ? 32 : textW(itemText(rw.val)) + 18)));
    if (o.value !== undefined) {
      value = { x: PAD, y: y + 15, text: o.value };
      w = Math.max(w, textW(o.value) + 2 * PAD);
      y += 26;
    }
    o.rows.forEach((rw) => {
      const kref = itemRef(rw.key);
      const vref = itemRef(rw.val);
      const key: LCell = { x: PAD, y, w: keyW, h: ROW_H, ...(kref ? { dot: { x: PAD + keyW / 2, y: y + ROW_H / 2 } } : { text: itemText(rw.key) }), tone: tone(itemState(rw.key)) };
      const val: LCell = {
        x: PAD + keyW,
        y,
        w: valW,
        h: ROW_H,
        ...(vref ? { dot: { x: PAD + keyW + valW / 2, y: y + ROW_H / 2 } } : { text: itemText(rw.val) }),
        tone: tone(itemState(rw.val) ?? rw.state),
      };
      rows.push({ y, h: ROW_H, key, val, keyIsName: !!rw.keyIsName, tone: tone(rw.state), kref, vref });
      y += ROW_H;
    });
    if (!o.rows.length) {
      rows.push({ y, h: ROW_H, key: { x: PAD, y, w: keyW, h: ROW_H, text: '', tone: 'normal' }, val: { x: PAD + keyW, y, w: valW, h: ROW_H, text: '', tone: 'normal' }, keyIsName: false, tone: 'normal' });
      y += ROW_H;
    }
    y += 8;
    w = Math.max(w, PAD + keyW + valW + PAD);
  } else {
    value = { x: PAD, y: y + 15, text: o.value ?? '' };
    w = Math.max(w, textW(o.value ?? '') + 2 * PAD);
    y += 30;
  }
  let more: Sized['more'];
  if (o.more) {
    more = { x: PAD, y: y + 8, text: `+${o.more} more` };
    y += MORE_H;
  }
  return { o, w: Math.ceil(w), h: Math.ceil(y), cells, rows, value, more };
}

function finalizeObject(s: Sized, x: number, y: number): LObject {
  const mv = (c: LCell & { ref?: string }): LCell => {
    const { ref, ...rest } = c;
    const out: LCell = { ...rest, x: x + c.x, y: y + c.y, ...(c.dot ? { dot: { x: x + c.dot.x, y: y + c.dot.y } } : {}) };
    if (ref) cellRefs.set(out, ref);
    return out;
  };
  const rows: LRow[] = s.rows.map((rw) => {
    const key = mv({ ...rw.key, ...(rw.kref ? { ref: rw.kref } : {}) });
    const val = mv({ ...rw.val, ...(rw.vref ? { ref: rw.vref } : {}) });
    return { y: y + rw.y, h: rw.h, key, val, keyIsName: rw.keyIsName, tone: rw.tone };
  });
  return {
    id: s.o.id,
    x,
    y,
    w: s.w,
    h: s.h,
    type: s.o.type,
    ...(s.o.note ? { note: s.o.note } : {}),
    tone: tone(s.o.state),
    cells: s.cells.map(mv),
    rows,
    ...(s.value ? { value: { ...s.value, x: x + s.value.x, y: y + s.value.y } } : {}),
    ...(s.more ? { more: { ...s.more, x: x + s.more.x, y: y + s.more.y } } : {}),
  };
}

/** Diagram needs a separate compact layout (more than one heap column in the wide one). */
export function needsCompact(model: DiagramModel): boolean {
  return Math.max(1, ...objectDepths(model).values()) > 1;
}
