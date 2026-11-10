/**
 * Curriculum Explorer client behaviour: filters + search over the server-rendered tree, URL
 * query sync, and the mastery overlay from IndexedDB. The predicate is pure (tested in
 * tests/unit/home/explorer.test.ts). Owner: home.
 */
import { MASTERY_LABELS, type MasteryLevel } from '../../contracts/lesson';
import { levelRank, normalizeLevel } from './model';

export interface ExplorerFilters {
  q: string;
  stage: string;
  status: string;
  mastery: string;
  depth: string;
  difficulty: string;
  origin: string;
}

export interface ExplorerRow {
  stage: string;
  status: 'complete' | 'draft' | 'missing' | string;
  depth: string;
  difficulty: string;
  origin: string;
  text: string;
  level: MasteryLevel;
}

export const FILTER_KEYS = ['stage', 'status', 'mastery', 'depth', 'difficulty', 'origin'] as const;

export function emptyFilters(): ExplorerFilters {
  return { q: '', stage: '', status: '', mastery: '', depth: '', difficulty: '', origin: '' };
}

export function isFiltering(f: ExplorerFilters): boolean {
  return !!f.q.trim() || FILTER_KEYS.some((k) => !!f[k]);
}

export function rowMatches(row: ExplorerRow, f: ExplorerFilters): boolean {
  if (f.stage && row.stage !== f.stage) return false;
  if (f.status) {
    if (f.status === 'written' ? row.status === 'missing' : row.status !== f.status) return false;
  }
  if (f.depth && row.depth !== f.depth) return false;
  if (f.difficulty && row.difficulty !== f.difficulty) return false;
  if (f.origin && row.origin !== f.origin) return false;
  if (f.mastery) {
    const r = levelRank(row.level);
    if (f.mastery === 'none' && row.level !== 'none') return false;
    if (f.mastery === 'active' && (r < levelRank('introduced') || r >= levelRank('proficient'))) return false;
    if (f.mastery === 'strong' && r < levelRank('proficient')) return false;
    if (f.mastery === 'mastered' && row.level !== 'mastered') return false;
  }
  const q = f.q.trim().toLowerCase();
  if (q) {
    for (const term of q.split(/\s+/)) if (!row.text.includes(term)) return false;
  }
  return true;
}

function formatHours(min: number): string {
  if (min < 60) return `${min} min`;
  const h = min / 60;
  return `${h >= 10 ? Math.round(h) : Math.round(h * 10) / 10} h`;
}

export function initExplorer(): void {
  const root = document.querySelector<HTMLElement>('[data-cx]');
  if (!root) return;
  const q = root.querySelector<HTMLInputElement>('[data-cx-q]')!;
  const selects = new Map<string, HTMLSelectElement>();
  root.querySelectorAll<HTMLSelectElement>('[data-cx-f]').forEach((s) => selects.set(s.dataset.cxF!, s));
  const rows = [...root.querySelectorAll<HTMLElement>('[data-cx-lesson]')];
  const modules = [...root.querySelectorAll<HTMLDetailsElement>('[data-cx-module]')];
  const stageSections = [...root.querySelectorAll<HTMLElement>('[data-cx-stage]')];
  const count = root.querySelector<HTMLElement>('[data-cx-count]')!;
  const empty = root.querySelector<HTMLElement>('[data-cx-empty]')!;
  const resets = [...root.querySelectorAll<HTMLButtonElement>('[data-cx-reset]')];
  const expand = root.querySelector<HTMLButtonElement>('[data-cx-expand]')!;
  const levels = new Map<string, MasteryLevel>();

  const read = (): ExplorerFilters => {
    const f = emptyFilters();
    f.q = q.value;
    for (const k of FILTER_KEYS) f[k] = selects.get(k)?.value ?? '';
    return f;
  };

  // Restore from the URL (?q=…&stage=…).
  const params = new URLSearchParams(location.search);
  if (params.get('q')) q.value = params.get('q')!;
  for (const k of FILTER_KEYS) {
    const v = params.get(k);
    const sel = selects.get(k);
    if (v && sel && [...sel.options].some((o) => o.value === v)) sel.value = v;
  }

  const apply = (syncUrl = true) => {
    const f = read();
    const filtering = isFiltering(f);
    let shown = 0;
    let minutes = 0;
    for (const el of rows) {
      const ok = rowMatches(
        {
          stage: el.dataset.stage ?? '',
          status: el.dataset.status ?? 'missing',
          depth: el.dataset.depth ?? 'core',
          difficulty: el.dataset.difficulty ?? '',
          origin: el.dataset.origin ?? '',
          text: el.dataset.text ?? '',
          level: levels.get(el.dataset.id ?? '') ?? 'none',
        },
        f,
      );
      el.toggleAttribute('data-cx-hidden', !ok);
      if (ok) {
        shown++;
        minutes += Number(el.dataset.min) || 0;
      }
    }
    for (const m of modules) {
      const visible = m.querySelectorAll('[data-cx-lesson]:not([data-cx-hidden])').length;
      const total = m.querySelectorAll('[data-cx-lesson]').length;
      m.toggleAttribute('data-cx-hidden', visible === 0);
      const c = m.querySelector<HTMLElement>('[data-cx-mcount]');
      if (c) c.textContent = filtering && visible !== total ? `${visible} of ${total} lessons` : `${total} lessons`;
      if (filtering) m.open = visible > 0;
    }
    for (const s of stageSections) s.toggleAttribute('data-cx-hidden', !s.querySelector('[data-cx-module]:not([data-cx-hidden])'));
    const total = rows.length;
    count.textContent = filtering ? `${shown} of ${total} lessons · ${formatHours(minutes)}` : `${total} lessons · ${formatHours(minutes)}`;
    empty.hidden = shown > 0;
    resets.forEach((b) => {
      if (b.closest('[data-cx-empty]')) return;
      b.hidden = !filtering;
    });
    if (syncUrl) {
      const u = new URL(location.href);
      u.search = '';
      if (f.q.trim()) u.searchParams.set('q', f.q.trim());
      for (const k of FILTER_KEYS) if (f[k]) u.searchParams.set(k, f[k]);
      history.replaceState(history.state, '', u);
    }
  };

  let t: ReturnType<typeof setTimeout> | undefined;
  q.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(apply, 120);
  });
  q.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && q.value) {
      q.value = '';
      apply();
    }
  });
  selects.forEach((s) => s.addEventListener('change', () => apply()));
  resets.forEach((b) =>
    b.addEventListener('click', () => {
      q.value = '';
      selects.forEach((s) => (s.value = ''));
      modules.forEach((m) => (m.open = false));
      apply();
      q.focus();
    }),
  );
  expand.addEventListener('click', () => {
    const anyClosed = modules.some((m) => !m.open && !m.hasAttribute('data-cx-hidden'));
    modules.forEach((m) => {
      if (!m.hasAttribute('data-cx-hidden')) m.open = anyClosed;
    });
    expand.textContent = anyClosed ? 'Collapse all' : 'Expand all';
  });
  if (isFiltering(read())) apply(false);

  // Mastery overlay: only touches the DOM when the learner has progress.
  void (async () => {
    try {
      const { getDB } = await import('../../lib/db');
      const progress = await getDB().progress.toArray();
      if (!progress.length) return;
      for (const p of progress) levels.set(p.lessonId, normalizeLevel(p.level));
      for (const el of rows) {
        const l = levels.get(el.dataset.id ?? '');
        const badge = el.querySelector<HTMLElement>('[data-cx-level]');
        if (!l || !badge) continue;
        badge.dataset.level = l;
        badge.textContent = MASTERY_LABELS[l];
        badge.hidden = false;
      }
      if (read().mastery) apply(false);
    } catch {
      /* IndexedDB unavailable: the explorer still works without mastery. */
    }
  })();
}
