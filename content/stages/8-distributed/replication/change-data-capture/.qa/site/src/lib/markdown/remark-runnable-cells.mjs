// remark plugin: turns runnable fences into <RunnableCell> MDX elements.
//
//   ```python run            -> <RunnableCell lang="python" code="…" />
//   ```output                -> (optional, directly after) becomes expected="…"
//
// Supported languages: python|py, sql, ts|typescript. Meta options:
//   nocheck            output is non-deterministic; scripts/verify-code.mjs skips comparison
//   title="…"          label shown in the cell header
//   setup="…"          name of a seed/setup fixture (e.g. a SQL seed database id)
//   seed="…"           RNG seed passed to the runtime
// Only applies to .mdx files (plain .md has no component scope). Owner: foundation.
import { parseMeta } from './meta.mjs';

const LANGS = { python: 'python', py: 'python', sql: 'sql', ts: 'ts', typescript: 'ts' };

/** @param {string} name @param {string | boolean} value */
function attr(name, value) {
  if (value === true) return { type: 'mdxJsxAttribute', name, value: null };
  return { type: 'mdxJsxAttribute', name, value: String(value) };
}

/** @param {any} file */
function isMdx(file) {
  const p = file?.path ?? file?.history?.at?.(-1) ?? '';
  return typeof p === 'string' ? p.endsWith('.mdx') : false;
}

export function remarkRunnableCells() {
  /** @param {any} tree @param {any} file */
  return (tree, file) => {
    if (!isMdx(file)) return;
    walk(tree);
  };
}

/** @param {any} parent */
function walk(parent) {
  if (!Array.isArray(parent.children)) return;
  for (let i = 0; i < parent.children.length; i++) {
    const node = parent.children[i];
    if (node.type === 'code') {
      const lang = LANGS[/** @type {keyof typeof LANGS} */ (String(node.lang ?? '').toLowerCase())];
      const { flags, attrs } = parseMeta(node.meta);
      if (lang && flags.has('run')) {
        const attributes = [attr('lang', lang), attr('code', node.value)];
        const next = parent.children[i + 1];
        if (next && next.type === 'code' && String(next.lang ?? '').toLowerCase() === 'output') {
          attributes.push(attr('expected', next.value));
          parent.children.splice(i + 1, 1);
        }
        if (flags.has('nocheck')) attributes.push(attr('nocheck', true));
        for (const key of ['title', 'setup', 'seed']) if (attrs[key] !== undefined) attributes.push(attr(key, attrs[key]));
        parent.children[i] = {
          type: 'mdxJsxFlowElement',
          name: 'RunnableCell',
          attributes,
          children: [],
          position: node.position,
        };
        continue;
      }
    }
    walk(node);
  }
}
