/**
 * Expected-vs-actual output comparison for runnable cells and scripts/verify-code.mjs.
 * Normalization: CRLF → LF, trailing whitespace on each line and trailing blank lines are
 * ignored; everything else (including leading spaces and blank lines inside) must match.
 * Pure; owner: runners.
 */

export function normalizeOutput(s: string): string {
  return s
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/[ \t]+$/, ''))
    .join('\n')
    .replace(/^\n+/, '')
    .replace(/\n+$/, '');
}

export function outputsMatch(expected: string, actual: string): boolean {
  return normalizeOutput(expected) === normalizeOutput(actual);
}

export type DiffLine =
  | { kind: 'same'; text: string; expectedLine: number; actualLine: number }
  | { kind: 'missing'; text: string; expectedLine: number }
  | { kind: 'extra'; text: string; actualLine: number };

/**
 * Line diff (longest common subsequence). `missing` = expected but not printed, `extra` =
 * printed but not expected. Inputs beyond 1,500 lines are compared line by line instead.
 */
export function diffOutput(expected: string, actual: string): DiffLine[] {
  const a = normalizeOutput(expected).split('\n');
  const b = normalizeOutput(actual).split('\n');
  if (a.length === 1 && a[0] === '') a.length = 0;
  if (b.length === 1 && b[0] === '') b.length = 0;
  if (a.length > 1500 || b.length > 1500) {
    const out: DiffLine[] = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (a[i] === b[i]) out.push({ kind: 'same', text: a[i]!, expectedLine: i + 1, actualLine: i + 1 });
      else {
        if (i < a.length) out.push({ kind: 'missing', text: a[i]!, expectedLine: i + 1 });
        if (i < b.length) out.push({ kind: 'extra', text: b[i]!, actualLine: i + 1 });
      }
    }
    return out;
  }
  const n = a.length;
  const m = b.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) lcs[i]![j] = a[i] === b[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ kind: 'same', text: a[i]!, expectedLine: i + 1, actualLine: j + 1 });
      i++;
      j++;
    } else if (lcs[i + 1]![j]! >= lcs[i]![j + 1]!) {
      out.push({ kind: 'missing', text: a[i]!, expectedLine: i + 1 });
      i++;
    } else {
      out.push({ kind: 'extra', text: b[j]!, actualLine: j + 1 });
      j++;
    }
  }
  for (; i < n; i++) out.push({ kind: 'missing', text: a[i]!, expectedLine: i + 1 });
  for (; j < m; j++) out.push({ kind: 'extra', text: b[j]!, actualLine: j + 1 });
  return out;
}

/** One-line summary: "Line 3: expected `[1, 2]`, got `[1, 2, 3]`". */
export function describeFirstDifference(expected: string, actual: string): string | null {
  const a = normalizeOutput(expected).split('\n');
  const b = normalizeOutput(actual).split('\n');
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] !== b[i]) {
      if (a[i] === undefined) return `Line ${i + 1}: extra output \`${b[i]}\``;
      if (b[i] === undefined) return `Line ${i + 1}: missing \`${a[i]}\``;
      return `Line ${i + 1}: expected \`${a[i]}\`, got \`${b[i]}\``;
    }
  }
  return null;
}
