/**
 * Render Markdown strings from data files (quiz prompts, exercise prompts, key points,
 * reference notes) to HTML at BUILD TIME, with the same Shiki dual themes and code chrome as
 * lessons. Never import from client islands: pass the resulting HTML as props.
 * Owner: foundation.
 */
import { createMarkdownProcessor, type MarkdownRenderer } from '@astrojs/markdown-remark';
import { shikiCodeChrome } from './shiki-code-chrome.mjs';
import { rehypeExternalLinks } from './rehype-external-links.mjs';

let processor: Promise<MarkdownRenderer> | null = null;

function getProcessor(): Promise<MarkdownRenderer> {
  processor ??= createMarkdownProcessor({
    syntaxHighlight: { type: 'shiki', excludeLangs: ['mermaid'] },
    shikiConfig: {
      themes: { light: 'github-light-default', dark: 'github-dark-default' },
      defaultColor: false,
      wrap: false,
      transformers: [shikiCodeChrome()],
    },
    rehypePlugins: [rehypeExternalLinks],
  } as Parameters<typeof createMarkdownProcessor>[0]);
  return processor;
}

const cache = new Map<string, string>();

/** Block Markdown → HTML. */
export async function renderMarkdown(md: string | undefined | null): Promise<string> {
  if (!md) return '';
  const hit = cache.get(md);
  if (hit !== undefined) return hit;
  const p = await getProcessor();
  const { code } = await p.render(md);
  cache.set(md, code);
  return code;
}

/** Inline Markdown → HTML without the wrapping <p> (for options, labels, table cells). */
export async function renderInline(md: string | undefined | null): Promise<string> {
  const html = await renderMarkdown(md);
  const m = /^<p>([\s\S]*)<\/p>\s*$/.exec(html.trim());
  return m && !m[1]!.includes('<p>') ? m[1]! : html;
}

/** Escapes text for safe interpolation into HTML. */
export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
