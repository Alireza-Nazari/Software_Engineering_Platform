/**
 * The review session: one card at a time, reveal, grade with Again/Hard/Good/Easy.
 * Keyboard: Space/Enter reveal (then Space = Good), 1–4 grade, U undo, E edit,
 * S suspend, Esc end session, ? shortcut help. OWNER: review.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, CircleAlert, Keyboard, Pause, PenLine, Undo2 } from 'lucide-react';
import type { FlashcardRecord, ReviewRating } from '../../../lib/db/schema';
import { formatInterval, describeInterval } from '../../../lib/srs/format';
import { LEARN_AHEAD_MS, pickNext, type Queue } from '../../../lib/srs/queue';
import type { IntervalPreview, Srs } from '../../../lib/srs/scheduler';
import { GRADE_HINTS, GRADE_LABELS, GRADES, STATE_LABELS, type DeckCard, type DeckLesson, type GradeUndo } from '../../../lib/srs/types';
import { isTyping, loadSrsStore } from '../shared';
import CardFace from './CardFace';

export interface SessionSummary {
  reviewed: number;
  again: number;
  durationMs: number;
}

interface Props {
  queue: Queue;
  srs: Srs;
  deckCards: Map<string, DeckCard>;
  deckLessons: Map<string, DeckLesson>;
  onEdit: (card: FlashcardRecord, onSaved: (c: FlashcardRecord) => void) => void;
  onEnd: (s: SessionSummary) => void;
}

interface Done {
  card: FlashcardRecord;
  rating: ReviewRating;
  undo: GradeUndo;
  from: 'learning' | 'review' | 'fresh';
}

export default function ReviewSession({ queue, srs, deckCards, deckLessons, onEdit, onEnd }: Props) {
  const [learning, setLearning] = useState<FlashcardRecord[]>(() => [...queue.learning, ...queue.waiting]);
  const [review, setReview] = useState<FlashcardRecord[]>(queue.review);
  const [fresh, setFresh] = useState<FlashcardRecord[]>(queue.fresh);
  const [history, setHistory] = useState<Done[]>([]);
  const [current, setCurrent] = useState<{ card: FlashcardRecord; from: Done['from'] } | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [help, setHelp] = useState(false);
  const shownAt = useRef(Date.now());
  const sinceNew = useRef(0);
  const startedAt = useRef(Date.now());
  const cardRef = useRef<HTMLDivElement>(null);
  const revealBtn = useRef<HTMLButtonElement>(null);

  const remaining = useMemo(() => ({ learning: learning.filter((c) => c.fsrs.due <= now + LEARN_AHEAD_MS).length, review: review.length, fresh: fresh.length }), [learning, review, fresh, now]);

  const advance = useCallback(
    (l = learning, r = review, f = fresh, excludeId?: string) => {
      const t = Date.now();
      setNow(t);
      const next = pickNext({ learning: l, review: r, fresh: f }, t, sinceNew.current, 4, excludeId) ?? (excludeId ? pickNext({ learning: l, review: r, fresh: f }, t, sinceNew.current) : null);
      setCurrent(next);
      setRevealed(false);
      shownAt.current = t;
      requestAnimationFrame(() => revealBtn.current?.focus({ preventScroll: true }));
    },
    [learning, review, fresh],
  );

  useEffect(() => {
    advance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When only future learning cards are left, tick so the "next card in" countdown updates.
  useEffect(() => {
    if (current || !learning.length) return;
    const id = setInterval(() => {
      setNow(Date.now());
      if (learning.some((c) => c.fsrs.due <= Date.now() + LEARN_AHEAD_MS)) advance();
    }, 15_000);
    return () => clearInterval(id);
  }, [current, learning, advance]);

  const previews: Record<ReviewRating, IntervalPreview> | null = useMemo(() => (current ? srs.preview(current.card.id, current.card.fsrs, now) : null), [current, srs, now]);

  const summary = (): SessionSummary => ({ reviewed: history.length, again: history.filter((h) => h.rating === 1).length, durationMs: Date.now() - startedAt.current });

  async function grade(rating: ReviewRating) {
    if (!current || !revealed || busy) return;
    setBusy(true);
    setError(null);
    try {
      const store = await loadSrsStore();
      const { card, undo } = await store.gradeCard(current.card.id, rating, { durationMs: Math.min(Date.now() - shownAt.current, 120_000) });
      const id = current.card.id;
      let l = learning.filter((c) => c.id !== id);
      const r = review.filter((c) => c.id !== id);
      const f = fresh.filter((c) => c.id !== id);
      // Cards still in (re)learning that come due today return to this session.
      const endOfToday = new Date();
      endOfToday.setHours(24, 0, 0, 0);
      if ((card.fsrs.state === 1 || card.fsrs.state === 3) && card.fsrs.due < endOfToday.getTime()) l = [...l, card];
      if (current.from === 'fresh') sinceNew.current = 0;
      else sinceNew.current++;
      setHistory((h) => [...h, { card: current.card, rating, undo, from: current.from }]);
      setLearning(l);
      setReview(r);
      setFresh(f);
      advance(l, r, f, id);
    } catch (e) {
      setError((e as Error).message || 'The grade could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  async function undo() {
    const last = history.at(-1);
    if (!last || busy) return;
    setBusy(true);
    try {
      const store = await loadSrsStore();
      await store.undoGrade(last.undo);
      const before = last.undo.before;
      const l = learning.filter((c) => c.id !== before.id);
      const r = review.filter((c) => c.id !== before.id);
      const f = fresh.filter((c) => c.id !== before.id);
      if (last.from === 'fresh') f.unshift(before);
      else if (last.from === 'review') r.unshift(before);
      else l.unshift(before);
      setHistory((h) => h.slice(0, -1));
      setLearning(l);
      setReview(r);
      setFresh(f);
      setCurrent({ card: before, from: last.from });
      setRevealed(true);
      setNow(Date.now());
    } catch (e) {
      setError((e as Error).message || 'Undo failed.');
    } finally {
      setBusy(false);
    }
  }

  async function suspend() {
    if (!current || busy) return;
    const id = current.card.id;
    try {
      const store = await loadSrsStore();
      await store.setSuspended(id, true);
      const l = learning.filter((c) => c.id !== id);
      const r = review.filter((c) => c.id !== id);
      const f = fresh.filter((c) => c.id !== id);
      setLearning(l);
      setReview(r);
      setFresh(f);
      advance(l, r, f);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function edit() {
    if (!current) return;
    onEdit(current.card, (c) => setCurrent((cur) => (cur ? { ...cur, card: c } : cur)));
  }

  function reveal() {
    setRevealed(true);
    requestAnimationFrame(() => cardRef.current?.querySelector<HTMLButtonElement>('[data-rating="3"]')?.focus({ preventScroll: true }));
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('dialog[open]')) return;
      const k = e.key;
      // A focused button already handles Space/Enter natively (no double action).
      if ((k === ' ' || k === 'Enter') && (e.target as HTMLElement | null)?.closest('button, a, summary')) return;
      if (k === '?') return setHelp((h) => !h);
      if (k === 'Escape') {
        if (help) return setHelp(false);
        return onEnd(summary());
      }
      if (k === 'u' || k === 'U' || k === 'z' || k === 'Z') return void undo();
      if (!current) return;
      if (!revealed && (k === ' ' || k === 'Enter')) {
        e.preventDefault();
        return reveal();
      }
      if (revealed && k === ' ') {
        e.preventDefault();
        return void grade(3);
      }
      if (revealed && ['1', '2', '3', '4'].includes(k)) {
        e.preventDefault();
        return void grade(Number(k) as ReviewRating);
      }
      if (k === 'e' || k === 'E') return edit();
      if (k === 's' || k === 'S') return void suspend();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const doneCount = history.length;
  const total = doneCount + remaining.learning + remaining.review + remaining.fresh;
  const lesson = current?.card.lessonId ? deckLessons.get(current.card.lessonId) : undefined;
  const nextLearning = !current && learning.length ? Math.min(...learning.map((c) => c.fsrs.due)) : null;

  return (
    <section className="review-session" aria-label="Review session" data-stage={lesson?.stage}>
      <div className="review-session-bar">
        <div className="review-counts" aria-label="Cards left in this session">
          <span className="review-count" data-kind="fresh" title="New">
            <span className="review-count-dot" aria-hidden /> {remaining.fresh} <span className="sr-only">new</span>
          </span>
          <span className="review-count" data-kind="learning" title="Learning">
            <span className="review-count-dot" aria-hidden /> {remaining.learning} <span className="sr-only">learning</span>
          </span>
          <span className="review-count" data-kind="review" title="Review">
            <span className="review-count-dot" aria-hidden /> {remaining.review} <span className="sr-only">to review</span>
          </span>
        </div>
        <div className="progress review-progress" role="progressbar" aria-label="Session progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={doneCount}>
          <span style={{ '--value': `${total ? (doneCount / total) * 100 : 100}%` } as React.CSSProperties} />
        </div>
        <div className="flex items-center gap-1">
          <button type="button" className="icon-btn icon-btn-sm" onClick={undo} disabled={!history.length || busy} aria-label="Undo last grade (U)" title="Undo (U)">
            <Undo2 size={15} aria-hidden />
          </button>
          <button type="button" className="icon-btn icon-btn-sm" onClick={() => setHelp((h) => !h)} aria-expanded={help} aria-label="Keyboard shortcuts (?)" title="Shortcuts (?)">
            <Keyboard size={15} aria-hidden />
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onEnd(summary())}>
            End <kbd className="kbd hidden sm:inline-flex">Esc</kbd>
          </button>
        </div>
      </div>

      {help && (
        <div className="review-help" role="note">
          <ul>
            <li><kbd className="kbd">Space</kbd> reveal answer, then grade Good</li>
            <li><kbd className="kbd">1</kbd>–<kbd className="kbd">4</kbd> Again, Hard, Good, Easy</li>
            <li><kbd className="kbd">U</kbd> undo the last grade</li>
            <li><kbd className="kbd">E</kbd> edit card · <kbd className="kbd">S</kbd> suspend card</li>
            <li><kbd className="kbd">Esc</kbd> end the session</li>
          </ul>
        </div>
      )}

      {error && (
        <p className="review-error" role="alert">
          <CircleAlert size={14} aria-hidden /> {error}
        </p>
      )}

      {current ? (
        <div className="review-card" ref={cardRef} key={`${current.card.id}-${doneCount}`}>
          <div className="review-card-meta">
            {lesson ? (
              <a className="review-card-source" href={lesson.href}>
                <span className="stage-tile">{lesson.stage}</span>
                <span className="code-chip">{lesson.code}</span>
                <span className="truncate">{lesson.title}</span>
              </a>
            ) : (
              <span className="review-card-source">
                <span className="badge">Your card</span>
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <span className="badge badge-outline">{STATE_LABELS[current.card.fsrs.state]}</span>
              {current.card.edited && current.card.source === 'lesson' && <span className="badge badge-outline">Edited</span>}
              <button type="button" className="icon-btn icon-btn-sm" onClick={edit} aria-label="Edit card (E)" title="Edit (E)">
                <PenLine size={14} aria-hidden />
              </button>
              <button type="button" className="icon-btn icon-btn-sm" onClick={suspend} aria-label="Suspend card (S)" title="Suspend (S)">
                <Pause size={14} aria-hidden />
              </button>
            </span>
          </div>
          <div className="review-card-body">
            <span className="eyebrow">Question</span>
            <CardFace card={current.card} side="front" deckCard={deckCards.get(current.card.id)} className="review-face review-face-front" />
            {revealed && (
              <div className="review-answer" aria-live="polite">
                <span className="eyebrow">Answer</span>
                <CardFace card={current.card} side="back" deckCard={deckCards.get(current.card.id)} className="review-face" />
              </div>
            )}
          </div>
          <div className="review-actions">
            {!revealed ? (
              <button ref={revealBtn} type="button" className="btn btn-primary btn-lg review-reveal" onClick={reveal}>
                Show answer <kbd className="kbd">Space</kbd>
              </button>
            ) : (
              <div className="review-grades" role="group" aria-label="How well did you recall it?">
                {GRADES.map((g) => {
                  const p = previews?.[g];
                  return (
                    <button key={g} type="button" className="review-grade" data-rating={g} onClick={() => grade(g)} disabled={busy} title={GRADE_HINTS[g]} aria-label={`${GRADE_LABELS[g]}, next review ${p ? describeInterval(p.intervalMs) : ''}`}>
                      <span className="review-grade-interval">{p ? formatInterval(p.intervalMs) : ''}</span>
                      <span className="review-grade-label">{GRADE_LABELS[g]}</span>
                      <kbd className="kbd">{g}</kbd>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : nextLearning ? (
        <div className="review-wait" role="status">
          <p className="text-md font-semibold text-fg">Next learning card in {formatInterval(Math.max(0, nextLearning - now))}</p>
          <p className="text-ui text-fg-muted">Short learning steps work best when you wait for them. Stay here, or come back later today.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => advance(learning, review, fresh)}>
              Check again
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onEnd(summary())}>
              Finish for now
            </button>
          </div>
        </div>
      ) : (
        <SessionDone onEnd={() => onEnd(summary())} reviewed={doneCount} again={history.filter((h) => h.rating === 1).length} onUndo={history.length ? undo : undefined} />
      )}
    </section>
  );
}

function SessionDone({ reviewed, again, onEnd, onUndo }: { reviewed: number; again: number; onEnd: () => void; onUndo?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="review-wait" role="status" tabIndex={-1} ref={ref}>
      <span className="empty-state-icon" aria-hidden>
        <Check size={20} />
      </span>
      <p className="text-md font-semibold text-fg">Session complete</p>
      <p className="text-ui text-fg-muted">
        You reviewed {reviewed} {reviewed === 1 ? 'card' : 'cards'}
        {reviewed ? `, recalling ${reviewed - again} of them` : ''}. Everything due today is done.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {onUndo && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onUndo}>
            <Undo2 size={13} aria-hidden /> Undo last
          </button>
        )}
        <button type="button" className="btn btn-primary btn-sm" onClick={onEnd}>
          Back to overview
        </button>
      </div>
    </div>
  );
}
