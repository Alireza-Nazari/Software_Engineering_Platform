/**
 * ⌘K trigger + palette dialog mounted in the top bar.
 * OWNER: discover (replace in place; keep the default export and the props contract).
 * Foundation ships a working minimal palette: "Go to" over the nav routes and stages.
 * The discover team adds Pagefind full-text results, glossary, notes and commands from
 * the command registry (src/lib/registries/commands.ts).
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { CornerDownLeft, Search } from 'lucide-react';
import type { QuickLink, SearchTriggerProps } from './types';
import './search.css';

export default function SearchTrigger({ quickLinksUrl }: SearchTriggerProps) {
  const [quickLinks, setQuickLinks] = useState<QuickLink[]>([]);
  const [loadError, setLoadError] = useState(false);
  const loaded = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [isMac, setIsMac] = useState(true);

  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent));
    const onKey = (e: globalThis.KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        open();
      } else if (e.key === '/' && !typing) {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return quickLinks.filter((l) => l.group !== 'Lesson');
    const words = q.split(/\s+/);
    return quickLinks.filter((l) => words.every((w) => `${l.label} ${l.hint ?? ''} ${l.group}`.toLowerCase().includes(w))).slice(0, 50);
  }, [query, quickLinks]);

  function open() {
    const d = dialogRef.current;
    if (!d || d.open) return;
    setQuery('');
    setActive(0);
    if (!loaded.current) {
      loaded.current = true;
      fetch(quickLinksUrl)
        .then((r) => (r.ok ? (r.json() as Promise<QuickLink[]>) : Promise.reject(new Error(String(r.status)))))
        .then(setQuickLinks)
        .catch(() => {
          loaded.current = false;
          setLoadError(true);
        });
    }
    d.showModal();
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function go(i: number) {
    const r = results[i];
    if (r) window.location.href = r.href;
  }

  function onInputKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(active);
    }
  }

  return (
    <>
      <button type="button" className="search-trigger" onClick={open} aria-label="Search (Command K)" aria-haspopup="dialog">
        <Search size={15} strokeWidth={1.75} aria-hidden />
        <span className="search-trigger-text">Search…</span>
        <span className="search-trigger-keys" aria-hidden>
          <kbd className="kbd">{isMac ? '⌘' : 'Ctrl'}</kbd>
          <kbd className="kbd">K</kbd>
        </span>
      </button>
      <dialog
        ref={dialogRef}
        className="palette"
        aria-label="Search and go to"
        onClick={(e) => {
          if (e.target === dialogRef.current) dialogRef.current?.close();
        }}
      >
        <div className="palette-input-row">
          <Search size={17} strokeWidth={1.75} aria-hidden className="text-fg-subtle" />
          <input
            ref={inputRef}
            className="palette-input"
            type="search"
            placeholder="Go to a page or stage…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onInputKey}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
            aria-activedescendant={results[active] ? `palette-opt-${active}` : undefined}
            aria-autocomplete="list"
          />
          <kbd className="kbd">Esc</kbd>
        </div>
        <ul id="palette-results" role="listbox" className="palette-list" aria-label="Results">
          {results.length === 0 && (
            <li className="palette-empty">{loadError ? 'Quick links could not be loaded.' : quickLinks.length ? 'No matches. Full-text search over lesson content arrives with the search index.' : 'Loading…'}</li>
          )}
          {results.map((r, i) => (
            <li
              key={`${r.group}:${r.href}`}
              id={`palette-opt-${i}`}
              role="option"
              aria-selected={i === active}
              className="palette-option"
              onMouseMove={() => setActive(i)}
              onClick={() => go(i)}
            >
              <span className="palette-group">{r.group}</span>
              <span className="palette-label">{r.label}</span>
              {r.hint && <span className="palette-hint">{r.hint}</span>}
              {i === active && <CornerDownLeft size={14} aria-hidden className="palette-enter" />}
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}
