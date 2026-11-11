/**
 * Cmd-K: the top-bar search trigger and the command palette behind it (SPEC 9.11, 14).
 * OWNER: discover. Contract: SearchTriggerProps (types.ts), mounted by the shell's TopBar.
 *
 * Sources, all local and offline:
 *   Go to / Stage / Lesson   /search/quick-links.json (fetched on first open)
 *   Glossary                 /glossary/terms.json     (fetched on first open)
 *   Commands                 src/registry/commands/*.ts via the command registry
 *   Full text                Pagefind index at `${base}pagefind/` (loaded on first query)
 *   Notes                    the learner's notes in IndexedDB (Dexie, dynamic import)
 * Typing ">" first restricts the palette to commands. Global keys: Cmd/Ctrl+K, "/", and
 * two-key "g x" shortcuts for routes that declare one (e.g. "g d" for the dashboard).
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  BookA,
  ClipboardCheck,
  Command,
  FileText,
  FlaskConical,
  FolderKanban,
  History,
  Info,
  Layers,
  LayoutDashboard,
  Library,
  ListChecks,
  Map as MapIcon,
  Monitor,
  Moon,
  NotebookPen,
  Palette,
  Search,
  Settings,
  Shapes,
  SquareTerminal,
  Sun,
  TextSearch,
  Waypoints,
  WifiOff,
  Download,
  Upload,
} from 'lucide-react';
import CommandPalette, { type PaletteItem, type PaletteSection } from '../command-palette/CommandPalette';
import { getCommands } from '../../lib/registries/commands';
import { rank } from '../../lib/search/match';
import { fullTextSearch, loadPagefind, safeExcerpt, type FullTextResult, type PagefindState } from '../../lib/search/pagefind';
import { pushRecent, readRecent, type RecentEntry } from '../../lib/search/recent';
import { searchNotes, type NoteHit } from '../../lib/search/notes';
import type { GlossaryQuickTerm } from '../../lib/glossary';
import type { CommandSpec } from '../../contracts/commands';
import type { QuickLink, SearchTriggerProps } from './types';
import './search.css';

const ICONS: Record<string, typeof Search> = {
  BookA, ClipboardCheck, Command, FileText, FlaskConical, FolderKanban, History, Info, Layers, LayoutDashboard, Library, ListChecks,
  Map: MapIcon, Monitor, Moon, NotebookPen, Palette, Search, Settings, Shapes, SquareTerminal, Sun, TextSearch, Waypoints, WifiOff, Download, Upload,
};
const icon = (name: string | undefined, fallback: typeof Search = Command): ReactNode => {
  const I = (name && ICONS[name]) || fallback;
  return <I size={15} strokeWidth={1.75} />;
};

type LoadState = 'idle' | 'loading' | 'ready' | 'error';

/** True when the key event comes from a place where the user is typing. */
function isTyping(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || !!el.closest?.('.cm-editor'));
}

export default function SearchTrigger({ quickLinksUrl, base }: SearchTriggerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isMac, setIsMac] = useState(true);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [links, setLinks] = useState<QuickLink[]>([]);
  const [terms, setTerms] = useState<GlossaryQuickTerm[]>([]);
  const [load, setLoad] = useState<LoadState>('idle');
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [pf, setPf] = useState<PagefindState | { status: 'idle' | 'loading' }>({ status: 'idle' });
  const [ft, setFt] = useState<{ q: string; results: FullTextResult[]; total: number; loading: boolean }>({ q: '', results: [], total: 0, loading: false });
  const [notes, setNotes] = useState<{ q: string; hits: NoteHit[] }>({ q: '', hits: [] });
  const commands = useMemo<CommandSpec[]>(() => getCommands(), []);
  const baseUrl = base.endsWith('/') ? base : `${base}/`;

  const ensureData = useCallback(() => {
    if (load === 'ready' || load === 'loading') return;
    setLoad('loading');
    const glossaryUrl = `${baseUrl}glossary/terms.json`;
    Promise.all([
      fetch(quickLinksUrl).then((r) => (r.ok ? (r.json() as Promise<QuickLink[]>) : Promise.reject(new Error(`quick links ${r.status}`)))),
      fetch(glossaryUrl)
        .then((r) => (r.ok ? (r.json() as Promise<GlossaryQuickTerm[]>) : []))
        .catch(() => [] as GlossaryQuickTerm[]),
    ])
      .then(([l, t]) => {
        setLinks(l);
        setTerms(t);
        setLoad('ready');
      })
      .catch(() => setLoad('error'));
  }, [load, quickLinksUrl, baseUrl]);

  const open = useCallback(() => {
    const d = dialogRef.current;
    if (!d || d.open) return;
    setQuery('');
    setActive(0);
    setRecent(readRecent());
    ensureData();
    d.showModal();
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [ensureData]);

  // Global shortcuts.
  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent));
    let pendingG = 0;
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        const d = dialogRef.current;
        if (d?.open) d.close();
        else open();
        return;
      }
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || dialogRef.current?.open) return;
      if (document.querySelector('dialog[open]')) return;
      if (e.key === '/') {
        e.preventDefault();
        open();
      } else if (e.key === 'g') {
        pendingG = Date.now();
      } else if (pendingG && Date.now() - pendingG < 1200 && /^[a-z]$/.test(e.key)) {
        pendingG = 0;
        const target = links.find((l) => l.shortcut === `g ${e.key}`)?.href ?? commands.find((c) => c.shortcut === `g ${e.key}` && c.href)?.href;
        if (target) window.location.assign(target);
        else if (load === 'idle') ensureData();
      } else {
        pendingG = 0;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, links, commands, load, ensureData]);

  // Preload quick links when idle so "g x" shortcuts work before the first open.
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    const t = w.requestIdleCallback ? w.requestIdleCallback(() => ensureData()) : window.setTimeout(() => ensureData(), 2000);
    return () => {
      if (!w.requestIdleCallback) window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const commandMode = query.startsWith('>');
  const q = (commandMode ? query.slice(1) : query).trim();

  // Full-text search (Pagefind), debounced; loaded on the first real query.
  useEffect(() => {
    if (commandMode || q.length < 2) {
      setFt((s) => (s.q === '' && !s.loading ? s : { q: '', results: [], total: 0, loading: false }));
      return;
    }
    let cancelled = false;
    setFt((s) => ({ ...s, loading: true }));
    (async () => {
      let state = pf.status === 'ready' || pf.status === 'missing' || pf.status === 'error' ? (pf as PagefindState) : null;
      if (!state) {
        setPf({ status: 'loading' });
        state = await loadPagefind(base);
        if (!cancelled) setPf(state);
      }
      if (state.status !== 'ready') {
        if (!cancelled) setFt({ q, results: [], total: 0, loading: false });
        return;
      }
      const res = await fullTextSearch(state.api, q, base, { limit: 6, debounce: 120 });
      if (!cancelled && res) setFt({ q, ...res, loading: false });
    })().catch(() => {
      if (!cancelled) setFt({ q, results: [], total: 0, loading: false });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, commandMode, base]);

  // Notes (IndexedDB).
  useEffect(() => {
    if (commandMode || q.length < 2) {
      setNotes({ q: '', hits: [] });
      return;
    }
    let cancelled = false;
    const t = window.setTimeout(() => {
      searchNotes(q, 4).then((hits) => {
        if (!cancelled) setNotes({ q, hits });
      });
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [q, commandMode]);

  const lessonHrefById = useMemo(() => new Map(links.filter((l) => l.id).map((l) => [l.id!, l.href])), [links]);

  const sections = useMemo<PaletteSection[]>(() => {
    const routes = links.filter((l) => l.group === 'Go to');
    const stages = links.filter((l) => l.group === 'Stage');
    const lessons = links.filter((l) => l.group === 'Lesson');
    const cmdItem = (c: CommandSpec, ranges?: [number, number][]): PaletteItem => ({
      key: `cmd:${c.id}`,
      label: c.label,
      ...(ranges ? { ranges } : {}),
      icon: icon(c.icon),
      ...(c.shortcut ? { meta: c.shortcut } : {}),
      ...(c.href ? { href: c.href } : {}),
      ...(c.run ? { run: c.run } : {}),
    });
    const routeItem = (l: QuickLink, ranges?: [number, number][]): PaletteItem => ({
      key: `route:${l.href}`,
      label: l.label,
      ...(ranges ? { ranges } : {}),
      ...(l.hint ? { hint: l.hint } : {}),
      icon: icon(l.icon, LayoutDashboard),
      ...(l.shortcut ? { meta: l.shortcut } : {}),
      href: l.href,
    });

    if (!q && !commandMode) {
      const out: PaletteSection[] = [];
      if (recent.length) {
        out.push({ id: 'recent', title: 'Recent', items: recent.map((r) => ({ key: `recent:${r.href}`, label: r.label, ...(r.hint ? { hint: r.hint } : {}), icon: <History size={15} strokeWidth={1.75} />, href: r.href })) });
      }
      out.push({ id: 'goto', title: 'Go to', items: routes.map((l) => routeItem(l)) });
      out.push({ id: 'commands', title: 'Commands', items: commands.filter((c) => c.group !== 'Go to').map((c) => cmdItem(c)) });
      if (load === 'error') out.push({ id: 'error', title: 'Search data', items: [], status: 'error', message: 'Lesson titles could not be loaded. Commands still work; reload the page to try again.' });
      return out;
    }

    if (commandMode) {
      const cmds = rank(commands.map((c) => ({ ...c, keywords: [...(c.keywords ?? []), c.group] })), q);
      const r = q ? rank(routes, q, 6) : routes.map((item) => ({ item, ranges: [] as [number, number][], score: 0 }));
      return [
        { id: 'commands', title: 'Commands', items: (q ? cmds : commands.map((item) => ({ item, ranges: [] as [number, number][] }))).map((s) => cmdItem(s.item, s.ranges)) },
        { id: 'goto', title: 'Go to', items: r.map((s) => routeItem(s.item, s.ranges)) },
      ];
    }

    const strong = (min: number) => <T,>(s: { score: number; item: T }) => s.score >= min;
    const out: PaletteSection[] = [];
    const goto = rank(routes, q, 4).filter(strong(60));
    if (goto.length) out.push({ id: 'goto', title: 'Go to', items: goto.map((s) => routeItem(s.item, s.ranges)) });
    const st = rank(stages, q, 3).filter(strong(60));
    if (st.length) out.push({ id: 'stages', title: 'Stages', items: st.map((s) => ({ key: `stage:${s.item.href}`, label: s.item.label, ranges: s.ranges, ...(s.item.hint ? { hint: s.item.hint } : {}), ...(s.item.stage !== undefined ? { stage: s.item.stage } : {}), href: s.item.href })) });

    const byCode = /^\d(\.\d{0,2}){0,2}$/.test(q) ? lessons.filter((l) => l.code?.startsWith(q)) : [];
    const ranked = rank(lessons.map((l) => ({ ...l, keywords: [l.code ?? '', ...(l.keywords ?? [])] })), q)
      .map((s) => ({ ...s, score: s.score + (s.item.status && s.item.status !== 'missing' ? 40 : 0) }))
      .sort((a, b) => b.score - a.score);
    const lessonHits = byCode.length ? byCode.slice(0, 8).map((item) => ({ item, ranges: [] as [number, number][] })) : ranked.filter(strong(ranked.some((s) => s.score >= 60) ? 30 : -Infinity)).slice(0, 8);
    if (lessonHits.length) {
      out.push({
        id: 'lessons',
        title: 'Lessons',
        items: lessonHits.map((s) => ({
          key: `lesson:${s.item.href}`,
          label: s.item.label,
          ranges: s.ranges,
          ...(s.item.hint ? { hint: s.item.hint } : {}),
          ...(s.item.code ? { meta: s.item.code } : {}),
          ...(s.item.stage !== undefined ? { stage: s.item.stage } : {}),
          ...(s.item.status === 'missing' ? { badge: 'Planned' } : s.item.status === 'draft' ? { badge: 'Draft' } : {}),
          href: s.item.href,
        })),
      });
    }

    const g = rank(terms.map((t) => ({ ...t, label: t.term, keywords: t.aliases })), q, 5).filter(strong(30));
    if (g.length) {
      out.push({
        id: 'glossary',
        title: 'Glossary',
        items: g.map((s) => ({ key: `term:${s.item.slug}`, label: s.item.term, ranges: s.ranges, hint: s.item.hint, icon: <BookA size={15} strokeWidth={1.75} />, href: `${baseUrl}glossary/#${s.item.slug}` })),
      });
    }

    const cm = rank(commands.map((c) => ({ ...c, keywords: [...(c.keywords ?? []), c.group] })), q, 4).filter(strong(60));
    if (cm.length) out.push({ id: 'commands', title: 'Commands', items: cm.map((s) => cmdItem(s.item, s.ranges)) });

    // Full text.
    const ftSection: PaletteSection = { id: 'fulltext', title: 'In lesson text', items: [] };
    if (q.length < 2) {
      // too short to search the index
    } else if (pf.status === 'missing') {
      ftSection.status = 'info';
      ftSection.message = import.meta.env.DEV
        ? 'The full-text index is built by `npm run build` (Pagefind) and is not available in the dev server. Titles, glossary and commands still work.'
        : 'The full-text index is not available on this device yet. Titles, glossary and commands still work.';
    } else if (pf.status === 'error') {
      ftSection.status = 'error';
      ftSection.message = 'Full-text search could not start. Titles, glossary and commands still work.';
    } else {
      if (ft.loading || pf.status === 'loading') ftSection.status = 'loading';
      for (const r of ft.q === q ? ft.results : []) {
        ftSection.items.push({
          key: `ft:${r.url}`,
          label: r.title,
          excerptHtml: safeExcerpt(r.excerpt),
          icon: r.kind === 'glossary' ? <BookA size={15} strokeWidth={1.75} /> : <FileText size={15} strokeWidth={1.75} />,
          ...(r.code ? { meta: r.code } : {}),
          ...(r.stage !== null ? { stage: r.stage } : {}),
          href: r.url,
        });
        for (const sub of r.sub.slice(0, 2)) ftSection.items.push({ key: `ft:${sub.url}`, label: sub.title, href: sub.url, nested: true });
      }
      if (!ftSection.items.length && (ft.loading || pf.status === 'loading')) ftSection.message = 'Searching lesson text…';
    }
    if (q.length >= 2) {
      ftSection.more = { key: 'ft:more', label: ft.total > ft.results.length ? `All ${ft.total} results for “${q}”` : `Open full search for “${q}”`, icon: <TextSearch size={15} strokeWidth={1.75} />, href: `${baseUrl}search/?q=${encodeURIComponent(q)}` };
    }
    out.push(ftSection);

    if (notes.q === q && notes.hits.length) {
      out.push({
        id: 'notes',
        title: 'Your notes',
        items: notes.hits.map((n) => {
          const lh = n.lessonId ? lessonHrefById.get(n.lessonId) : undefined;
          return { key: `note:${n.id}`, label: n.title, hint: n.snippet, icon: <NotebookPen size={15} strokeWidth={1.75} />, href: lh ? `${lh}${n.anchor ? `#${n.anchor}` : ''}` : `${baseUrl}knowledge/` };
        }),
      });
    }
    return out;
  }, [links, terms, commands, recent, load, q, commandMode, pf, ft, notes, lessonHrefById, baseUrl]);

  const count = sections.reduce((a, s) => a + s.items.length, 0);
  useEffect(() => setActive(0), [q, commandMode]);
  useEffect(() => {
    // Keep the active index valid when async sections arrive.
    const total = sections.reduce((a, s) => a + s.items.length + (s.more ? 1 : 0), 0);
    if (active >= total) setActive(Math.max(0, total - 1));
  }, [sections, active]);

  function select(item: PaletteItem, { newTab }: { newTab: boolean }) {
    if (item.href) {
      const group = sections.find((s) => s.items.includes(item) || s.more === item);
      if (!item.key.startsWith('ft:more') && !item.key.startsWith('recent:')) {
        pushRecent({ label: item.label, href: item.href, group: group?.title ?? '', ...(item.hint && item.hint.length < 80 ? { hint: item.hint } : {}) });
      }
      if (newTab) {
        window.open(item.href, '_blank', 'noopener');
        return;
      }
      dialogRef.current?.close();
      window.location.assign(item.href);
    } else if (item.run) {
      dialogRef.current?.close();
      void item.run();
    }
  }

  const mod = isMac ? '⌘' : 'Ctrl';
  return (
    <>
      <button ref={triggerRef} type="button" className="search-trigger" onClick={open} aria-label={`Search and commands (${isMac ? 'Command' : 'Control'} K)`} aria-haspopup="dialog" aria-keyshortcuts="Meta+K Control+K /">
        <Search size={15} strokeWidth={1.75} aria-hidden />
        <span className="search-trigger-text">Search…</span>
        <span className="search-trigger-keys" aria-hidden>
          <kbd className="kbd">{mod}</kbd>
          <kbd className="kbd">K</kbd>
        </span>
      </button>
      <CommandPalette
        dialogRef={dialogRef}
        inputRef={inputRef}
        label="Search lessons, glossary and commands"
        placeholder={commandMode ? 'Run a command…' : 'Search lessons, terms, notes… or type > for commands'}
        query={query}
        onQueryChange={setQuery}
        sections={sections}
        active={active}
        onActiveChange={setActive}
        onSelect={select}
        onClose={() => triggerRef.current?.focus({ preventScroll: true })}
        announcement={q ? (count ? `${count} results` : load === 'loading' ? 'Loading' : 'No results') : ''}
        empty={
          <div className="palette-empty">
            {load === 'loading' ? (
              <>
                <span className="skeleton palette-skeleton" data-size="lg" />
                <span className="skeleton palette-skeleton" />
              </>
            ) : (
              <>
                <strong>No results for “{q}”</strong>
                <p>Try fewer or shorter words, a lesson code such as 1.01.15, or type &gt; to see commands.</p>
              </>
            )}
          </div>
        }
        footer={
          <>
            <span className="palette-footer-keys" data-desktop>
              <kbd className="kbd">↑</kbd>
              <kbd className="kbd">↓</kbd>
              navigate
            </span>
            <span className="palette-footer-keys">
              <kbd className="kbd">↵</kbd>
              open
            </span>
            <span className="palette-footer-keys" data-desktop>
              <kbd className="kbd">{mod}</kbd>
              <kbd className="kbd">↵</kbd>
              new tab
            </span>
            <span className="palette-footer-keys" data-desktop>
              <kbd className="kbd">&gt;</kbd>
              commands
            </span>
            <span className="palette-footer-spacer" />
            <a href={`${baseUrl}search/${q ? `?q=${encodeURIComponent(q)}` : ''}`}>Full search</a>
          </>
        }
      />
    </>
  );
}
