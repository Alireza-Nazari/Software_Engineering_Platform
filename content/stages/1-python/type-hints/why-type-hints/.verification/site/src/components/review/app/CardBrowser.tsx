/**
 * Deck browser: search, filter, edit, suspend, reset, delete, and add learner cards.
 * OWNER: review.
 */
import { useMemo, useState } from 'react';
import { Pause, PenLine, Play, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import type { FlashcardRecord } from '../../../lib/db/schema';
import { isLeech, matchesFilter, matchesSearch, type CardFilter } from '../../../lib/srs/cards';
import { relativeDay } from '../../../lib/srs/format';
import { plainText } from '../../../lib/srs/markdown';
import { STATE_LABELS, type DeckLesson } from '../../../lib/srs/types';

const FILTERS: { id: CardFilter; label: string }[] = [
  { id: 'all', label: 'All cards' },
  { id: 'due', label: 'Due now' },
  { id: 'new', label: 'New' },
  { id: 'learning', label: 'Learning' },
  { id: 'review', label: 'Review' },
  { id: 'suspended', label: 'Suspended' },
  { id: 'leech', label: 'Hard (4+ lapses)' },
  { id: 'custom', label: 'Your cards' },
  { id: 'edited', label: 'Edited lesson cards' },
];

const PAGE = 50;

export default function CardBrowser({
  cards,
  lessons,
  initialFilter = 'all',
  onEdit,
  onCreate,
  onSuspend,
  onReset,
  onDelete,
}: {
  cards: FlashcardRecord[];
  lessons: Map<string, DeckLesson>;
  initialFilter?: CardFilter;
  onEdit: (c: FlashcardRecord) => void;
  onCreate: () => void;
  onSuspend: (c: FlashcardRecord, s: boolean) => Promise<void>;
  onReset: (c: FlashcardRecord) => Promise<void>;
  onDelete: (c: FlashcardRecord) => Promise<void>;
}) {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<CardFilter>(initialFilter);
  const [lesson, setLesson] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [confirm, setConfirm] = useState<string | null>(null);
  const now = Date.now();

  const lessonOptions = useMemo(() => {
    const ids = new Set(cards.map((c) => c.lessonId).filter((x): x is string => !!x));
    return [...ids].map((id) => ({ id, label: lessons.get(id) ? `${lessons.get(id)!.code} ${lessons.get(id)!.title}` : id })).sort((a, b) => a.label.localeCompare(b.label));
  }, [cards, lessons]);

  const shown = useMemo(
    () =>
      cards
        .filter((c) => matchesFilter(c, filter, now) && (!lesson || c.lessonId === lesson) && matchesSearch(c, q, c.lessonId ? lessons.get(c.lessonId)?.title : undefined))
        .sort((a, b) => (a.lessonId ?? '~').localeCompare(b.lessonId ?? '~') || a.createdAt - b.createdAt),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cards, filter, lesson, q, lessons],
  );

  return (
    <div className="card-browser">
      <div className="card-browser-toolbar">
        <label className="card-search">
          <Search size={14} aria-hidden />
          <span className="sr-only">Search cards</span>
          <input className="input" type="search" placeholder="Search questions, answers, tags" value={q} onChange={(e) => (setQ(e.target.value), setLimit(PAGE))} />
        </label>
        <label className="sr-only" htmlFor="card-filter">
          Filter
        </label>
        <select id="card-filter" className="select card-select" value={filter} onChange={(e) => (setFilter(e.target.value as CardFilter), setLimit(PAGE))}>
          {FILTERS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="card-lesson-filter">
          Lesson
        </label>
        <select id="card-lesson-filter" className="select card-select" value={lesson} onChange={(e) => (setLesson(e.target.value), setLimit(PAGE))}>
          <option value="">All lessons</option>
          {lessonOptions.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </select>
        <button type="button" className="btn btn-primary btn-sm card-new" onClick={onCreate}>
          <Plus size={14} aria-hidden /> New card
        </button>
      </div>
      <p className="hint" aria-live="polite">
        {shown.length} {shown.length === 1 ? 'card' : 'cards'}
      </p>
      {shown.length === 0 ? (
        <div className="empty-state empty-state-plain">
          <p className="text-md font-semibold text-fg">{cards.length ? 'No cards match' : 'No cards yet'}</p>
          <p className="max-w-[52ch] text-ui text-fg-muted">{cards.length ? 'Try another filter or clear the search.' : 'Open a lesson to add its key-point cards, or write your own.'}</p>
        </div>
      ) : (
        <ul className="card-list">
          {shown.slice(0, limit).map((c) => {
            const l = c.lessonId ? lessons.get(c.lessonId) : undefined;
            const due = c.fsrs.state !== 0 && !c.suspended ? relativeDay(c.fsrs.due, now) : null;
            return (
              <li key={c.id} className="card-row" data-suspended={c.suspended || undefined} data-stage={l?.stage}>
                <div className="card-row-main">
                  <p className="card-row-front">{plainText(c.front, 140)}</p>
                  <p className="card-row-back">{plainText(c.back, 160)}</p>
                  <div className="card-row-meta">
                    {l ? (
                      <a className="card-row-lesson" href={l.href}>
                        <span className="stage-tile">{l.stage}</span>
                        <span className="code-chip">{l.code}</span>
                      </a>
                    ) : (
                      <span className="badge">Your card</span>
                    )}
                    <span className="badge badge-outline">{c.suspended ? 'Suspended' : STATE_LABELS[c.fsrs.state]}</span>
                    {c.edited && c.source === 'lesson' && <span className="badge badge-outline">Edited</span>}
                    {isLeech(c) && <span className="badge badge-warning">{c.fsrs.lapses} lapses</span>}
                    {due && <span className="hint">Due {due.toLowerCase()}</span>}
                    {c.tags.filter((t) => t !== 'key-point').map((t) => (
                      <span key={t} className="code-chip">
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="card-row-actions">
                  <button type="button" className="icon-btn icon-btn-sm" onClick={() => onEdit(c)} aria-label={`Edit card: ${plainText(c.front, 60)}`} title="Edit">
                    <PenLine size={14} aria-hidden />
                  </button>
                  <button type="button" className="icon-btn icon-btn-sm" onClick={() => onSuspend(c, !c.suspended)} aria-label={`${c.suspended ? 'Resume' : 'Suspend'} card`} title={c.suspended ? 'Resume' : 'Suspend'}>
                    {c.suspended ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
                  </button>
                  <button type="button" className="icon-btn icon-btn-sm" onClick={() => onReset(c)} aria-label="Reset scheduling (card becomes new)" title="Reset scheduling" disabled={c.fsrs.state === 0}>
                    <RotateCcw size={14} aria-hidden />
                  </button>
                  {confirm === c.id ? (
                    <span className="card-confirm">
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => (setConfirm(null), void onDelete(c))}>
                        {c.source === 'custom' ? 'Delete' : 'Remove'}
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirm(null)}>
                        Keep
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="icon-btn icon-btn-sm" onClick={() => setConfirm(c.id)} aria-label={c.source === 'custom' ? 'Delete card' : 'Remove card from deck'} title={c.source === 'custom' ? 'Delete' : 'Remove from deck'}>
                      <Trash2 size={14} aria-hidden />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {shown.length > limit && (
        <button type="button" className="btn btn-secondary btn-sm self-center" onClick={() => setLimit((n) => n + PAGE)}>
          Show {Math.min(PAGE, shown.length - limit)} more
        </button>
      )}
    </div>
  );
}
