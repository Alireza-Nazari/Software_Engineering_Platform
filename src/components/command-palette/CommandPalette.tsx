/**
 * Generic command palette: a modal <dialog> with a combobox input and a grouped listbox.
 * Presentation and keyboard model only; the sources (routes, lessons, Pagefind, glossary,
 * notes, commands) are composed by src/components/search/SearchTrigger.tsx.
 *
 * Keyboard: ArrowUp/ArrowDown (or Ctrl+P / Ctrl+N) move, Home/End jump, Enter opens,
 * Cmd/Ctrl+Enter opens a link in a new tab, Escape closes (native dialog). Focus stays in the
 * input; the active option is exposed with aria-activedescendant (WAI-ARIA combobox pattern).
 * Owner: discover.
 */
import { Fragment, useEffect, useId, useMemo, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { CornerDownLeft, LoaderCircle, Search } from 'lucide-react';
import { splitByRanges } from '../../lib/search/match';
import './palette.css';

export interface PaletteItem {
  key: string;
  label: string;
  /** Highlight ranges in `label`. */
  ranges?: [number, number][];
  hint?: string;
  /** Pre-sanitized HTML excerpt with <mark> (full-text results). */
  excerptHtml?: string;
  icon?: ReactNode;
  /** Small trailing text, e.g. a lesson code or a shortcut. */
  meta?: string;
  /** Badge such as "Planned". */
  badge?: string;
  /** Stage number for the stage dot. */
  stage?: number;
  href?: string;
  run?: () => void | Promise<void>;
  /** Indented sub-result (a section inside a page). */
  nested?: boolean;
}

export interface PaletteSection {
  id: string;
  title: string;
  items: PaletteItem[];
  /** Shown instead of (or below) items. */
  status?: 'loading' | 'info' | 'error';
  message?: string;
  /** Trailing link row, e.g. "All results for …". */
  more?: PaletteItem;
}

export interface CommandPaletteProps {
  dialogRef: RefObject<HTMLDialogElement | null>;
  inputRef: RefObject<HTMLInputElement | null>;
  query: string;
  onQueryChange: (q: string) => void;
  sections: PaletteSection[];
  active: number;
  onActiveChange: (i: number) => void;
  onSelect: (item: PaletteItem, opts: { newTab: boolean }) => void;
  onClose?: () => void;
  placeholder?: string;
  label: string;
  /** Rendered when no section has items or messages. */
  empty?: ReactNode;
  /** Live-region text describing the results (for screen readers). */
  announcement?: string;
  footer?: ReactNode;
}

export default function CommandPalette(props: CommandPaletteProps) {
  const { dialogRef, inputRef, query, onQueryChange, sections, active, onActiveChange, onSelect, onClose, placeholder, label, empty, announcement, footer } = props;
  const uid = useId().replace(/:/g, '');
  const listId = `${uid}-list`;
  const listRef = useRef<HTMLDivElement>(null);

  const flat = useMemo(() => {
    const out: PaletteItem[] = [];
    for (const s of sections) {
      out.push(...s.items);
      if (s.more) out.push(s.more);
    }
    return out;
  }, [sections]);
  const optionId = (i: number) => `${uid}-opt-${i}`;
  const current = flat[active];

  useEffect(() => {
    if (!current) return;
    document.getElementById(optionId(active))?.scrollIntoView({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, current]);

  function move(delta: number) {
    if (!flat.length) return;
    onActiveChange((active + delta + flat.length) % flat.length);
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    const ctrlOnly = e.ctrlKey && !e.metaKey && !e.altKey;
    if (e.key === 'ArrowDown' || (ctrlOnly && e.key === 'n')) {
      e.preventDefault();
      move(1);
    } else if (e.key === 'ArrowUp' || (ctrlOnly && e.key === 'p')) {
      e.preventDefault();
      move(-1);
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      onActiveChange(Math.min(flat.length - 1, active + 8));
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      onActiveChange(Math.max(0, active - 8));
    } else if ((e.key === 'Home' || e.key === 'End') && e.ctrlKey) {
      e.preventDefault();
      onActiveChange(e.key === 'Home' ? 0 : flat.length - 1);
    } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (current) onSelect(current, { newTab: e.metaKey || e.ctrlKey });
    }
  }

  const hasContent = sections.some((s) => s.items.length || s.message || s.more);
  let index = -1;

  const renderItem = (item: PaletteItem) => {
    index += 1;
    const i = index;
    const selected = i === active;
    return (
      <div
        key={item.key}
        id={optionId(i)}
        role="option"
        aria-selected={selected}
        className="palette-option"
        data-nested={item.nested || undefined}
        data-has-excerpt={item.excerptHtml ? true : undefined}
        onMouseMove={() => {
          if (!selected) onActiveChange(i);
        }}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => onSelect(item, { newTab: e.metaKey || e.ctrlKey })}
      >
        <span className="palette-icon" aria-hidden="true">
          {item.icon ?? (item.stage !== undefined ? <span className="palette-stage-dot" data-stage={item.stage} /> : null)}
        </span>
        <span className="palette-text">
          <span className="palette-line">
            <span className="palette-label">
              {item.ranges?.length
                ? splitByRanges(item.label, item.ranges).map((p, k) => (p.hit ? <mark key={k}>{p.text}</mark> : <Fragment key={k}>{p.text}</Fragment>))
                : item.label}
            </span>
            {item.badge && <span className="palette-badge">{item.badge}</span>}
            {item.hint && !item.excerptHtml && <span className="palette-hint">{item.hint}</span>}
          </span>
          {item.excerptHtml && <span className="palette-excerpt" dangerouslySetInnerHTML={{ __html: item.excerptHtml }} />}
        </span>
        {item.meta && <span className="palette-meta">{item.meta}</span>}
        <span className="palette-enter" aria-hidden="true">
          <CornerDownLeft size={14} strokeWidth={1.75} />
        </span>
      </div>
    );
  };

  return (
    <dialog
      ref={dialogRef}
      className="palette"
      aria-label={label}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close();
      }}
    >
      <div className="palette-input-row">
        <Search size={17} strokeWidth={1.75} aria-hidden className="palette-input-icon" />
        <input
          ref={inputRef}
          className="palette-input"
          type="text"
          inputMode="search"
          enterKeyHint="go"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={placeholder}
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={onKey}
          role="combobox"
          aria-label={label}
          aria-expanded={flat.length > 0}
          aria-controls={listId}
          aria-activedescendant={current ? optionId(active) : undefined}
          aria-autocomplete="list"
        />
        <button type="button" className="palette-esc" onClick={() => dialogRef.current?.close()} aria-label="Close search">
          <kbd className="kbd">Esc</kbd>
        </button>
      </div>
      <div ref={listRef} id={listId} role="listbox" aria-label="Results" className="palette-list">
        {!hasContent && empty}
        {sections.map((s) =>
          s.items.length || s.message || s.more ? (
            <div key={s.id} role="group" aria-labelledby={`${uid}-g-${s.id}`} className="palette-section">
              <div id={`${uid}-g-${s.id}`} className="palette-section-title" aria-hidden="true">
                <span>{s.title}</span>
                {s.status === 'loading' && <LoaderCircle size={12} className="palette-spin" aria-hidden />}
              </div>
              {s.items.map(renderItem)}
              {s.message && (
                <p className="palette-message" data-status={s.status} role={s.status === 'error' ? 'alert' : undefined}>
                  {s.message}
                </p>
              )}
              {s.more && renderItem(s.more)}
            </div>
          ) : null,
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
      {footer && <div className="palette-footer">{footer}</div>}
    </dialog>
  );
}
