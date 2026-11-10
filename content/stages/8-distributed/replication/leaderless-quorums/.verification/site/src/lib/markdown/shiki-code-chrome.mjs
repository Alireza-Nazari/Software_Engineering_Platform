// Shiki transformer: wraps every highlighted block in the design-system code chrome.
//   - header with file title (title="…") or language label, and a Copy button
//   - line highlights from {1,3-5}
//   - diff view: ```diff, or any language with lines prefixed by "+ " / "- " when meta has `diff`
//   - line numbers with `showLineNumbers`
// The Copy button is wired by the delegated script in src/components/shell/GlobalScripts.astro.
// Owner: foundation.
import { parseMeta } from './meta.mjs';

const LANG_LABELS = {
  py: 'Python', python: 'Python', sql: 'SQL', ts: 'TypeScript', typescript: 'TypeScript', js: 'JavaScript',
  javascript: 'JavaScript', tsx: 'TSX', jsx: 'JSX', sh: 'Shell', bash: 'Bash', zsh: 'Zsh', shell: 'Shell',
  console: 'Console', json: 'JSON', yaml: 'YAML', yml: 'YAML', toml: 'TOML', html: 'HTML', css: 'CSS',
  go: 'Go', c: 'C', diff: 'Diff', dockerfile: 'Dockerfile', text: 'Text', plaintext: 'Text', txt: 'Text',
  md: 'Markdown', markdown: 'Markdown', ini: 'INI', http: 'HTTP', graphql: 'GraphQL', rust: 'Rust', hcl: 'HCL',
};

const copyIcon = {
  type: 'element',
  tagName: 'svg',
  properties: { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', ariaHidden: 'true' },
  children: [
    { type: 'element', tagName: 'rect', properties: { width: 14, height: 14, x: 8, y: 8, rx: 2, ry: 2 }, children: [] },
    { type: 'element', tagName: 'path', properties: { d: 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2' }, children: [] },
  ],
};

export function shikiCodeChrome() {
  return {
    name: 'sea:code-chrome',
    /** @this {any} @param {any} node */
    pre(node) {
      const { flags } = parseMeta(this.options.meta?.__raw);
      node.properties.tabindex = '0';
      node.properties['data-language'] = this.options.lang;
      if (flags.has('showLineNumbers')) this.addClassToHast(node, 'has-line-numbers');
    },
    /** @this {any} @param {any} node @param {number} line */
    line(node, line) {
      const { flags, lines } = parseMeta(this.options.meta?.__raw);
      if (lines.has(line)) this.addClassToHast(node, 'highlighted');
      if (this.options.lang === 'diff' || flags.has('diff')) {
        const text = String(this.source ?? '').split('\n')[line - 1] ?? '';
        if (text.startsWith('+')) this.addClassToHast(node, 'diff-add');
        else if (text.startsWith('-')) this.addClassToHast(node, 'diff-remove');
      }
    },
    /** @this {any} @param {any} root */
    root(root) {
      const pre = root.children.find((/** @type {any} */ c) => c.type === 'element' && c.tagName === 'pre');
      if (!pre) return;
      const { attrs } = parseMeta(this.options.meta?.__raw);
      const lang = String(this.options.lang ?? 'text');
      const label = LANG_LABELS[/** @type {keyof typeof LANG_LABELS} */ (lang)] ?? lang;
      const headLeft = attrs.title
        ? { type: 'element', tagName: 'span', properties: { class: 'code-title' }, children: [{ type: 'text', value: attrs.title }] }
        : { type: 'element', tagName: 'span', properties: { class: 'code-lang' }, children: [{ type: 'text', value: label }] };
      const head = {
        type: 'element',
        tagName: 'div',
        properties: { class: 'code-head' },
        children: [
          headLeft,
          {
            type: 'element',
            tagName: 'button',
            properties: { type: 'button', class: 'code-copy', 'aria-label': `Copy ${label} code`, 'data-copy': '' },
            children: [copyIcon, { type: 'element', tagName: 'span', properties: { 'data-copy-label': '' }, children: [{ type: 'text', value: 'Copy' }] }],
          },
        ],
      };
      root.children = [
        {
          type: 'element',
          tagName: 'div',
          properties: { class: 'code-block not-prose', 'data-lang': lang },
          children: [head, pre],
        },
      ];
    },
  };
}
