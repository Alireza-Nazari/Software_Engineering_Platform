/**
 * Tiny, safe Markdown → HTML renderer for learner notes (preview in the notes drawer and the
 * Knowledge Base). Learner text is untrusted: everything is HTML-escaped FIRST, then a small
 * CommonMark-ish subset is recognised. No raw HTML, only http(s)/mailto/relative links.
 * Supported: ATX headings, paragraphs, line breaks, **bold**, *italic*, ~~strike~~, `code`,
 * fenced code blocks, > quotes, - / * / 1. lists (one level, plus "- [ ]" task items),
 * --- rules and [links](url). PURE. Owner: data.
 */

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Only safe URL schemes survive; anything else becomes "#". Input is already escaped. */
export function safeUrl(raw: string): string {
  const url = raw.trim();
  const decoded = url.replace(/&amp;/g, '&');
  if (/^(https?:|mailto:)/i.test(decoded)) return url;
  if (/^[a-z][a-z0-9+.-]*:/i.test(decoded)) return '#';
  if (/^\/\//.test(decoded)) return '#';
  return url;
}

function inline(s: string): string {
  // Code spans first, protected from further formatting.
  const codes: string[] = [];
  let out = s.replace(/`([^`\n]+)`/g, (_m, c: string) => {
    codes.push(`<code>${c}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  out = out.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (_m, text: string, url: string) => {
    const u = safeUrl(url);
    const ext = /^https?:/i.test(u);
    return `<a href="${u}"${ext ? ' rel="noopener noreferrer" target="_blank"' : ''}>${text}</a>`;
  });
  out = out
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_\n]+)__/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>')
    .replace(/(^|[^_\w])_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>')
    .replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
  return out.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => codes[Number(i)]);
}

export function renderMarkdown(src: string): string {
  const lines = escapeHtml(src.replace(/\r\n?/g, '\n')).split('\n');
  const html: string[] = [];
  let i = 0;
  const isBlank = (l: string) => /^\s*$/.test(l);
  const listRe = /^\s*([-*+]|\d+[.)])\s+(.*)$/;
  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      i++;
      continue;
    }
    const fence = /^\s*(```|~~~)\s*([\w+-]*)\s*$/.exec(line);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !new RegExp(`^\\s*${fence[1]}\\s*$`).test(lines[i])) body.push(lines[i++]);
      i++; // closing fence (or EOF)
      html.push(`<pre><code${fence[2] ? ` data-lang="${fence[2]}"` : ''}>${body.join('\n')}</code></pre>`);
      continue;
    }
    const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (h) {
      const level = Math.min(6, h[1].length + 2); // notes nest under page headings: # → h3
      html.push(`<h${level}>${inline(h[2])}</h${level}>`);
      i++;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      html.push('<hr>');
      i++;
      continue;
    }
    if (/^\s*&gt;/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && /^\s*&gt;/.test(lines[i])) body.push(lines[i++].replace(/^\s*&gt;\s?/, ''));
      html.push(`<blockquote>${renderMarkdownEscaped(body)}</blockquote>`);
      continue;
    }
    const li = listRe.exec(line);
    if (li) {
      const ordered = /\d/.test(li[1]);
      const items: string[] = [];
      while (i < lines.length) {
        const m = listRe.exec(lines[i]);
        if (m && /\d/.test(m[1]) === ordered) {
          items.push(m[2]);
          i++;
        } else if (!isBlank(lines[i]) && /^\s{2,}\S/.test(lines[i]) && items.length) {
          items[items.length - 1] += ` ${lines[i].trim()}`;
          i++;
        } else break;
      }
      const tag = ordered ? 'ol' : 'ul';
      html.push(
        `<${tag}>${items
          .map((t) => {
            const task = /^\[([ xX])\]\s+(.*)$/.exec(t);
            if (task) return `<li class="task"><span class="task-box" data-checked="${task[1] !== ' '}" aria-hidden="true"></span>${inline(task[2])}</li>`;
            return `<li>${inline(t)}</li>`;
          })
          .join('')}</${tag}>`,
      );
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && !isBlank(lines[i]) && !/^\s*(```|~~~|#{1,6}\s|&gt;)/.test(lines[i]) && !listRe.test(lines[i])) para.push(lines[i++]);
    html.push(`<p>${para.map(inline).join('<br>')}</p>`);
  }
  return html.join('\n');
}

/** Render already-escaped lines (blockquote bodies) without escaping twice. */
function renderMarkdownEscaped(lines: string[]): string {
  const unescape = (s: string) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
  return renderMarkdown(lines.map(unescape).join('\n'));
}

/** Plain-text excerpt of a Markdown note (for lists and search results). */
export function excerpt(md: string, max = 160): string {
  const text = md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
    .replace(/[*_~]{1,2}([^*_~]+)[*_~]{1,2}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
