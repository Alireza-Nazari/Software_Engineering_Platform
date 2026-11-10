/**
 * Whether any `<stage>/exam*.yaml` file exists under the content root. The exams collection is
 * optional until stage exams are authored; callers skip it when nothing exists so the build does
 * not log "empty collection" warnings. Build-time only. Owner: foundation.
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export function hasExamFiles(root = process.env.SEA_CONTENT_DIR ?? './content/stages'): boolean {
  if (!existsSync(root)) return false;
  return readdirSync(root).some((d) => {
    const dir = join(root, d);
    return statSync(dir).isDirectory() && readdirSync(dir).some((f) => /^exam.*\.yaml$/.test(f));
  });
}
