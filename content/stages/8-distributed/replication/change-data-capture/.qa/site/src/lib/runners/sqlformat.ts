/**
 * Plain-text rendering of SQL result sets. This exact format is what a SQL cell's ```output
 * block contains, and scripts/verify-code.mjs reproduces it with Python's sqlite3 (keep the two
 * in sync: see `format_sql_value` / `format_sql_table` there).
 *
 *   id | name
 *   ---+------
 *   1  | Ada
 *
 * NULL prints as NULL, blobs as x'0a0b', integral floats like JavaScript (3.0 → 3).
 * Owner: runners.
 */
import type { SqlResultSet } from './types';

export function formatSqlValue(v: unknown): string {
  if (v === null || v === undefined) return 'NULL';
  if (v instanceof Uint8Array) return `x'${Array.from(v, (b) => b.toString(16).padStart(2, '0')).join('')}'`;
  if (typeof v === 'number') return String(v);
  return String(v);
}

export function formatSqlTable(columns: string[], values: unknown[][]): string {
  const rows = values.map((r) => r.map(formatSqlValue));
  const widths = columns.map((c, i) => Math.max(c.length, ...rows.map((r) => (r[i] ?? '').length)));
  const line = (cells: string[]) =>
    cells
      .map((c, i) => c.padEnd(widths[i]!))
      .join(' | ')
      .trimEnd();
  return [line(columns), widths.map((w) => '-'.repeat(w)).join('-+-'), ...rows.map(line)].join('\n');
}

/** Every result set, separated by a blank line ('' when the statements return no rows). */
export function formatSqlResults(sets: SqlResultSet[]): string {
  return sets.map((s) => formatSqlTable(s.columns, s.values)).join('\n\n');
}
