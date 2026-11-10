/**
 * Lesson highlights in the DOM: paints stored highlights into #lesson-content as <mark>
 * elements and reports which ones could not be re-anchored (content changed). Owner: data.
 */
import type { HighlightRecord } from '../../lib/db/schema';
import { findQuote, textIndex, unwrapAll, wrapRange } from '../../lib/notes/anchor';

export const LESSON_ROOT = '#lesson-content';

export function lessonRoot(): HTMLElement | null {
  return document.querySelector<HTMLElement>(LESSON_ROOT);
}

/** Repaint all highlights. Returns the ids that could not be found in the current text. */
export function paintHighlights(root: HTMLElement, highlights: HighlightRecord[]): string[] {
  unwrapAll(root);
  const orphans: string[] = [];
  // Resolve positions against the clean text first, then wrap from the end so earlier offsets
  // stay valid while the DOM is being split.
  const { text } = textIndex(root);
  const placed = highlights
    .map((h) => ({ h, at: findQuote(text, h) }))
    .filter((x) => {
      if (!x.at) orphans.push(x.h.id);
      return !!x.at;
    })
    .sort((a, b) => b.at!.start - a.at!.start);
  for (const { h, at } of placed) {
    const marks = wrapRange(root, at!.start, at!.end, () => {
      const m = document.createElement('mark');
      m.className = 'sea-hl';
      m.dataset.color = h.color;
      m.dataset.hlId = h.id;
      if (h.note) m.title = h.note;
      return m;
    });
    if (!marks.length) orphans.push(h.id);
  }
  return orphans;
}

/** The h2 section currently at the top of the viewport (for notes and bookmarks). */
export function currentSection(): { id: string; title: string } | undefined {
  const heads = [...document.querySelectorAll<HTMLElement>(`${LESSON_ROOT} h2[id]`)];
  let cur: HTMLElement | undefined;
  for (const h of heads) {
    if (h.getBoundingClientRect().top <= 140) cur = h;
    else break;
  }
  cur ??= heads[0];
  return cur ? { id: cur.id, title: (cur.textContent ?? '').trim() } : undefined;
}

export function scrollToHighlight(id: string): boolean {
  const m = document.querySelector<HTMLElement>(`mark.sea-hl[data-hl-id="${CSS.escape(id)}"]`);
  if (!m) return false;
  m.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  document.querySelectorAll(`mark.sea-hl[data-hl-id="${CSS.escape(id)}"]`).forEach((x) => {
    x.classList.add('sea-hl-flash');
    window.setTimeout(() => x.classList.remove('sea-hl-flash'), 1600);
  });
  return true;
}

export function scrollToSection(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  history.replaceState(null, '', `#${id}`);
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}
