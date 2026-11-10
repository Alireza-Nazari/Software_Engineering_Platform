/**
 * Reads coverage/coverage.json (written by scripts/check-coverage.mjs in the prebuild hook).
 * BUILD-TIME ONLY. Returns null when the report has not been generated, so pages can show a
 * designed error state instead of failing the build. Owner: home.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CoverageReport } from '../../contracts/coverage';

let cached: CoverageReport | null | undefined;

export function getCoverageReport(): CoverageReport | null {
  if (cached !== undefined) return cached;
  const file = join(process.cwd(), 'coverage', 'coverage.json');
  try {
    cached = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as CoverageReport) : null;
  } catch {
    cached = null;
  }
  return cached;
}

/** Syllabus record count straight from coverage/syllabus.json (always committed). */
export function getSyllabusCount(): number {
  const report = getCoverageReport();
  if (report) return report.overall.total;
  try {
    const s = JSON.parse(readFileSync(join(process.cwd(), 'coverage', 'syllabus.json'), 'utf8')) as { items: unknown[] };
    return s.items.length;
  } catch {
    return 0;
  }
}
