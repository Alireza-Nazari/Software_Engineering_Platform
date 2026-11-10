// rehype plugin: external http(s) links open in a new tab with rel="noopener noreferrer"
// and carry data-external (styled with a small arrow; the offline indicator can mark them).
// Owner: foundation.

export function rehypeExternalLinks() {
  /** @param {any} tree */
  return (tree) => {
    visit(tree);
  };
}

/** @param {any} node */
function visit(node) {
  if (node.type === 'element' && node.tagName === 'a') {
    const href = String(node.properties?.href ?? '');
    if (/^https?:\/\//i.test(href)) {
      node.properties.target = '_blank';
      node.properties.rel = ['noopener', 'noreferrer'];
      node.properties.dataExternal = '';
    }
  }
  if (Array.isArray(node.children)) node.children.forEach(visit);
}
