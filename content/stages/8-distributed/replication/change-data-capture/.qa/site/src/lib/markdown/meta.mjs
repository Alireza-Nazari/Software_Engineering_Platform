// Parses a code-fence meta string such as: run nocheck title="app.py" seed="42" {1,3-5}
// into { flags: Set<string>, attrs: Record<string,string>, lines: Set<number> }.
// Pure; shared by the remark plugins and the Shiki transformer. Owner: foundation.

/**
 * @param {string | null | undefined} meta
 * @returns {{ flags: Set<string>, attrs: Record<string, string>, lines: Set<number> }}
 */
export function parseMeta(meta) {
  const flags = new Set();
  /** @type {Record<string, string>} */
  const attrs = {};
  const lines = new Set();
  if (!meta) return { flags, attrs, lines };
  const re = /([A-Za-z][\w-]*)=(?:"([^"]*)"|'([^']*)'|(\S+))|\{([\d,\s-]+)\}|(\S+)/g;
  let m;
  while ((m = re.exec(meta))) {
    if (m[1]) attrs[m[1]] = m[2] ?? m[3] ?? m[4] ?? '';
    else if (m[5]) {
      for (const part of m[5].split(',')) {
        const [a, b] = part.trim().split('-').map(Number);
        if (!Number.isFinite(a)) continue;
        const end = Number.isFinite(b) ? b : a;
        for (let i = a; i <= end; i++) lines.add(i);
      }
    } else if (m[6]) flags.add(m[6]);
  }
  return { flags, attrs, lines };
}
