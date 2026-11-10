// remark plugin: inserts the auto-rendered template section 2 (<Objectives />, built from
// front matter objectives + prerequisites) right after section 1 ("## Why this matters") of
// every lesson (content/stages/<stage>/<module>/<lesson>/index.mdx). If a lesson has no
// "Why this matters" section, it goes before the first H2. Owner: foundation.

/** @param {any} file */
function isLesson(file) {
  const p = String(file?.path ?? file?.history?.at?.(-1) ?? '').replace(/\\/g, '/');
  return /\/stages\/\d-[^/]+\/[^/]+\/[^/]+\/index\.mdx$/.test(p);
}

/** @param {any} node */
function text(node) {
  if (!node) return '';
  if (typeof node.value === 'string') return node.value;
  return Array.isArray(node.children) ? node.children.map(text).join('') : '';
}

export function remarkLessonTemplate() {
  /** @param {any} tree @param {any} file */
  return (tree, file) => {
    if (!isLesson(file)) return;
    const kids = tree.children;
    const h2s = kids.map((n, i) => ({ n, i })).filter(({ n }) => n.type === 'heading' && n.depth === 2);
    if (kids.some((n) => n.type === 'mdxJsxFlowElement' && n.name === 'Objectives')) return;
    const why = h2s.findIndex(({ n }) => text(n).trim().toLowerCase() === 'why this matters');
    let at;
    if (why >= 0) at = h2s[why + 1]?.i ?? kids.length;
    else at = h2s[0]?.i ?? kids.length;
    kids.splice(at, 0, { type: 'mdxJsxFlowElement', name: 'Objectives', attributes: [], children: [] });
  };
}
