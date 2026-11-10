/**
 * Step-trace model shared by every lab-ds explorer.
 *
 * An operation (insert, remove, search, sort…) is computed eagerly by a pure function into a
 * list of frames. Each frame is a full snapshot of the structure plus a short explanation and
 * the elements to highlight. The UI only replays frames, so every explorer is deterministic,
 * steppable backwards and trivially testable without a DOM.
 * Owner: lab-ds.
 */

/** Visual role of a highlighted element. Mapped to design tokens in lab.css. */
export type Mark = 'active' | 'compare' | 'found' | 'new' | 'removed' | 'visited' | 'path' | 'muted' | 'pivot' | 'sorted';

/** Tone of the explanation for a frame. */
export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface Frame<S> {
  /** Full snapshot of the structure at this step (never mutated afterwards). */
  state: S;
  /** One short sentence: what happens in this step. */
  title: string;
  /** Optional longer explanation: why, and what it costs. */
  detail?: string;
  tone?: Tone;
  /** Element key → mark. Keys are explorer-specific (an index, a node id, a vertex name…). */
  marks?: Record<string, Mark>;
  /** Optional named pointers (lo, mid, hi, cur, head…) → element key. */
  pointers?: Record<string, string | number>;
  /** Optional source line (1-based) highlighted in a pseudo-code panel. */
  line?: number;
}

export interface Op<S> {
  /** Short label for the history log, e.g. "insert 42". */
  label: string;
  frames: Frame<S>[];
}

/** Collects frames while an algorithm runs. `snap` must return a deep copy. */
export class Recorder<S> {
  readonly frames: Frame<S>[] = [];
  constructor(private readonly snap: () => S) {}
  add(title: string, extra: Omit<Frame<S>, 'state' | 'title'> = {}): this {
    this.frames.push({ state: this.snap(), title, ...extra });
    return this;
  }
  op(label: string): Op<S> {
    return { label, frames: this.frames.length ? this.frames : [{ state: this.snap(), title: label }] };
  }
}

/** The state an operation leaves behind (its last frame). */
export function finalState<S>(op: Op<S>): S {
  const last = op.frames[op.frames.length - 1];
  if (!last) throw new Error(`Operation "${op.label}" produced no frames`);
  return last.state;
}

/** Deep copy for plain JSON-like snapshots. */
export function clone<T>(value: T): T {
  return structuredClone(value);
}

/** Parse a user-typed list such as "5, 3 8;1" into numbers (ignores blanks, rejects junk). */
export function parseNumberList(text: string, { min = -999, max = 999, limit = 32 } = {}): { values: number[]; error?: string } {
  const parts = text
    .split(/[\s,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return { values: [], error: 'Enter at least one number.' };
  if (parts.length > limit) return { values: [], error: `Use at most ${limit} values so every step stays readable.` };
  const values: number[] = [];
  for (const p of parts) {
    if (!/^-?\d+$/.test(p)) return { values: [], error: `"${p}" is not a whole number.` };
    const n = Number(p);
    if (n < min || n > max) return { values: [], error: `Keep values between ${min} and ${max}.` };
    values.push(n);
  }
  return { values };
}

/** Parse one whole number typed by the learner. */
export function parseInteger(text: string, { min = -999, max = 999 } = {}): { value?: number; error?: string } {
  const t = text.trim();
  if (!t) return { error: 'Type a value first.' };
  if (!/^-?\d+$/.test(t)) return { error: `"${t}" is not a whole number.` };
  const n = Number(t);
  if (n < min || n > max) return { error: `Keep values between ${min} and ${max}.` };
  return { value: n };
}

/** Deterministic pseudo-random generator (mulberry32) so "Random" inputs are reproducible in tests. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInts(count: number, lo: number, hi: number, seed = Date.now()): number[] {
  const r = rng(seed);
  return Array.from({ length: count }, () => lo + Math.floor(r() * (hi - lo + 1)));
}

export function randomDistinctInts(count: number, lo: number, hi: number, seed = Date.now()): number[] {
  const r = rng(seed);
  const pool = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, Math.min(count, pool.length));
}
