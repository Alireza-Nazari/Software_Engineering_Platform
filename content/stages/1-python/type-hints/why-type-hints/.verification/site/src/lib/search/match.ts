/**
 * Ranking for the Cmd-K palette's local sources (routes, stages, lessons, commands, glossary).
 * Pure, tiny and client-safe. Owner: discover.
 *
 * Scoring, highest first: exact label, label prefix, word prefix, substring, then a
 * subsequence ("fuzzy") match of the whole query inside the label. Every query word must be
 * found somewhere in the label, keywords or hint, so multi-word queries narrow results.
 */

export function fold(s: string): string {
  return s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export interface Matchable {
  label: string;
  hint?: string;
  keywords?: string[];
}

export interface Scored<T> {
  item: T;
  score: number;
  /** [start, end) ranges in `label` to highlight. */
  ranges: [number, number][];
}

/** Score one item; null when it does not match. */
export function scoreItem(item: Matchable, query: string): { score: number; ranges: [number, number][] } | null {
  const q = fold(query).trim();
  if (!q) return { score: 0, ranges: [] };
  const label = fold(item.label);
  const extra = fold(`${item.hint ?? ''} ${(item.keywords ?? []).join(' ')}`);
  const words = q.split(/\s+/).filter(Boolean);

  for (const w of words) if (!label.includes(w) && !extra.includes(w) && !isSubsequence(w, label)) return null;

  let score = 0;
  let ranges: [number, number][] = [];
  if (label === q) score = 1000;
  else if (label.startsWith(q)) score = 800;
  else {
    const at = label.indexOf(q);
    if (at > 0 && /[\s\-_/.(·]/.test(label[at - 1]!)) score = 650;
    else if (at >= 0) score = 500;
  }
  if (score > 0) {
    const at = label.indexOf(q);
    ranges = [[at, at + q.length]];
  } else {
    // Each word on its own.
    let wordScore = 0;
    for (const w of words) {
      const at = label.indexOf(w);
      if (at >= 0) {
        wordScore += at === 0 || /[\s\-_/.(·]/.test(label[at - 1]!) ? 120 : 70;
        ranges.push([at, at + w.length]);
      } else if (extra.includes(w)) {
        wordScore += 30;
      } else {
        const sub = subsequenceRanges(w, label);
        if (sub) {
          wordScore += 10;
          ranges.push(...sub);
        }
      }
    }
    score = wordScore;
  }
  // Shorter labels win ties ("Lists" over "Lists of lists").
  score -= Math.min(label.length, 80) / 10;
  return { score, ranges: mergeRanges(ranges) };
}

export function rank<T extends Matchable>(items: T[], query: string, limit = Infinity): Scored<T>[] {
  const out: Scored<T>[] = [];
  for (const item of items) {
    const s = scoreItem(item, query);
    if (s) out.push({ item, ...s });
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, limit);
}

export function isSubsequence(needle: string, hay: string): boolean {
  if (needle.length < 2) return hay.includes(needle);
  let i = 0;
  for (let j = 0; j < hay.length && i < needle.length; j++) if (hay[j] === needle[i]) i++;
  return i === needle.length;
}

function subsequenceRanges(needle: string, hay: string): [number, number][] | null {
  if (needle.length < 2) return null;
  const out: [number, number][] = [];
  let i = 0;
  for (let j = 0; j < hay.length && i < needle.length; j++) {
    if (hay[j] === needle[i]) {
      out.push([j, j + 1]);
      i++;
    }
  }
  return i === needle.length ? out : null;
}

export function mergeRanges(r: [number, number][]): [number, number][] {
  const s = [...r].sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const x of s) {
    const last = out[out.length - 1];
    if (last && x[0] <= last[1]) last[1] = Math.max(last[1], x[1]);
    else out.push([x[0], x[1]]);
  }
  return out;
}

/** Splits text into plain and highlighted parts for rendering. */
export function splitByRanges(text: string, ranges: [number, number][]): { text: string; hit: boolean }[] {
  const parts: { text: string; hit: boolean }[] = [];
  let pos = 0;
  for (const [a, b] of ranges) {
    if (a > pos) parts.push({ text: text.slice(pos, a), hit: false });
    if (b > a) parts.push({ text: text.slice(a, b), hit: true });
    pos = b;
  }
  if (pos < text.length) parts.push({ text: text.slice(pos), hit: false });
  return parts;
}
