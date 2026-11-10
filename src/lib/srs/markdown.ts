/**
 * A tiny, safe Markdown renderer for learner-written card text in the browser (custom and
 * edited cards). Lesson cards use build-time HTML instead. Everything is HTML-escaped first;
 * only this subset is recognised:
 *   ```lang fenced code```, `inline code`, **bold**, *italic* / _italic_, blank-line paragraphs,
 *   "- " / "* " bullet lists, single newlines as line breaks.
 * No links, images or raw HTML (learner text never becomes markup). OWNER: review.
 */

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function inline(text: string): string {
  // Split out code spans first so their content is not formatted.
  const parts = text.split(/(`[^`\n]+`)/g);
  return parts
    .map((p) => {
      if (p.length > 1 && p.startsWith('`') && p.endsWith('`')) return `<code>${escapeHtml(p.slice(1, -1))}</code>`;
      return escapeHtml(p)
        .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
        .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>')
        .replace(/(^|[^_\w])_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>')
        .replace(/\n/g, '<br>');
    })
    .join('');
}

export function renderCardMarkdown(src: string): string {
  const out: string[] = [];
  const text = src.replace(/\r\n?/g, '\n').trim();
  if (!text) return '';
  const fence = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)(?:\n```|$)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = fence.exec(text))) {
    if (m.index > last) out.push(blocks(text.slice(last, m.index)));
    const lang = m[1] ? ` data-lang="${escapeHtml(m[1])}"` : '';
    out.push(`<pre class="card-code"${lang}><code>${escapeHtml(m[2] ?? '')}</code></pre>`);
    last = fence.lastIndex;
  }
  if (last < text.length) out.push(blocks(text.slice(last)));
  return out.filter(Boolean).join('');
}

function blocks(chunk: string): string {
  return chunk
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => {
      const lines = b.split('\n');
      if (lines.every((l) => /^\s*[-*]\s+/.test(l))) {
        return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^\s*[-*]\s+/, ''))}</li>`).join('')}</ul>`;
      }
      return `<p>${inline(b)}</p>`;
    })
    .join('');
}

/** Plain-text preview (for lists): strips Markdown markers and collapses whitespace. */
export function plainText(src: string, max = 160): string {
  const t = src
    .replace(/```[a-zA-Z0-9_+-]*\n?/g, '')
    .replace(/[`*_]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}
