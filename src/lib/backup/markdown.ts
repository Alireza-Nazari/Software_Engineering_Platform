/**
 * Markdown export of the learner's notes (and highlights), grouped by lesson. PURE. Owner: data.
 */
import type { HighlightRecord, NoteRecord } from '../db/schema';

export interface LessonInfo {
  code: string;
  title: string;
  /** Absolute or site-relative URL of the lesson. */
  href?: string;
}

export interface NotesExportOptions {
  exportedAt: number;
  lessons?: (id: string) => LessonInfo | undefined;
  includeHighlights?: boolean;
  /** Origin used to make lesson links absolute (e.g. location.origin). */
  origin?: string;
}

const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

function lessonHeading(id: string, info: LessonInfo | undefined, origin?: string): string {
  if (!info) return `## ${id}`;
  const link = info.href ? ` ([open](${origin ?? ''}${info.href}))` : '';
  return `## ${info.code} · ${info.title}${link}`;
}

/** Demote headings inside a note body so they nest under the note's "###" heading. */
export function demoteHeadings(md: string, by = 3): string {
  let inFence = false;
  return md
    .split('\n')
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
      if (inFence) return line;
      const m = /^(#{1,6})(\s+.*)$/.exec(line);
      if (!m) return line;
      return `${'#'.repeat(Math.min(6, m[1].length + by))}${m[2]}`;
    })
    .join('\n');
}

export function notesToMarkdown(notes: NoteRecord[], highlights: HighlightRecord[], opts: NotesExportOptions): string {
  const live = notes.filter((n) => !n.deletedAt);
  const hls = opts.includeHighlights === false ? [] : highlights.filter((h) => !h.deletedAt);
  const groups = new Map<string, { notes: NoteRecord[]; highlights: HighlightRecord[] }>();
  const key = (id?: string) => id ?? '';
  for (const n of live) {
    const g = groups.get(key(n.lessonId)) ?? { notes: [], highlights: [] };
    g.notes.push(n);
    groups.set(key(n.lessonId), g);
  }
  for (const h of hls) {
    const g = groups.get(key(h.lessonId)) ?? { notes: [], highlights: [] };
    g.highlights.push(h);
    groups.set(key(h.lessonId), g);
  }
  const order = [...groups.keys()].sort((a, b) => {
    if (!a) return 1;
    if (!b) return -1;
    const ia = opts.lessons?.(a)?.code ?? a;
    const ib = opts.lessons?.(b)?.code ?? b;
    return ia.localeCompare(ib, undefined, { numeric: true });
  });

  const out: string[] = [
    '# SE Academy — my notes',
    '',
    `Exported ${iso(opts.exportedAt)}. ${live.length} note${live.length === 1 ? '' : 's'}${hls.length ? `, ${hls.length} highlight${hls.length === 1 ? '' : 's'}` : ''}.`,
    '',
  ];
  if (!order.length) out.push('_No notes yet._', '');
  for (const k of order) {
    const g = groups.get(k)!;
    out.push(k ? lessonHeading(k, opts.lessons?.(k), opts.origin) : '## Free-standing notes', '');
    for (const n of g.notes.sort((a, b) => a.createdAt - b.createdAt)) {
      out.push(`### ${n.title || 'Untitled note'}`, '');
      const meta = [`Updated ${iso(n.updatedAt)}`, n.anchor ? `section \`#${n.anchor}\`` : '', n.tags.length ? `tags: ${n.tags.map((t) => `#${t}`).join(' ')}` : ''].filter(Boolean);
      out.push(`_${meta.join(' · ')}_`, '');
      out.push(demoteHeadings(n.body.trim() || '_(empty)_'), '');
    }
    if (g.highlights.length) {
      out.push('### Highlights', '');
      for (const h of g.highlights.sort((a, b) => a.createdAt - b.createdAt)) {
        out.push(`> ${h.quote.replace(/\s+/g, ' ').trim()}`);
        if (h.note) out.push('', `${h.note.trim()}`);
        out.push('');
      }
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}
