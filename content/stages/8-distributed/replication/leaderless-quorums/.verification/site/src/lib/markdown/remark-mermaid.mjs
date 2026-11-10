// remark plugin: ```mermaid fences become <Mermaid code="…" caption="…" alt="…" /> in MDX.
// Meta: caption="…" alt="…" title="…". Owner: foundation. See ADR-0004 (client-side Mermaid).
import { parseMeta } from './meta.mjs';

/** @param {any} file */
function isMdx(file) {
  const p = file?.path ?? file?.history?.at?.(-1) ?? '';
  return typeof p === 'string' ? p.endsWith('.mdx') : false;
}

export function remarkMermaid() {
  /** @param {any} tree @param {any} file */
  return (tree, file) => {
    if (!isMdx(file)) return;
    walk(tree);
  };
}

/** @param {any} parent */
function walk(parent) {
  if (!Array.isArray(parent.children)) return;
  parent.children = parent.children.map((/** @type {any} */ node) => {
    if (node.type === 'code' && String(node.lang ?? '').toLowerCase() === 'mermaid') {
      const { attrs } = parseMeta(node.meta);
      const attributes = [{ type: 'mdxJsxAttribute', name: 'code', value: node.value }];
      for (const key of ['caption', 'alt', 'title']) {
        if (attrs[key] !== undefined) attributes.push({ type: 'mdxJsxAttribute', name: key, value: attrs[key] });
      }
      return { type: 'mdxJsxFlowElement', name: 'Mermaid', attributes, children: [], position: node.position };
    }
    walk(node);
    return node;
  });
}
