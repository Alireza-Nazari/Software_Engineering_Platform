/**
 * Compact "today's review queue" card for the dashboard and the knowledge base
 * (panels). Reads the queue from the local deck. OWNER: review.
 */
import { useEffect, useState } from 'react';
import { ArrowRight, CalendarCheck, Layers } from 'lucide-react';
import { href } from '../../lib/paths';
import { queueCounts } from '../../lib/srs/queue';
import { relativeDay } from '../../lib/srs/format';
import { loadSrsStore, useDeckVersion } from './shared';

interface Snap {
  due: number;
  fresh: number;
  total: number;
  deck: number;
  next: number | null;
  reviewedToday: number;
}

export default function DuePanel({ variant = 'dashboard' }: { variant?: 'dashboard' | 'knowledge' }) {
  const version = useDeckVersion();
  const [s, setS] = useState<Snap | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        const store = await loadSrsStore();
        const now = Date.now();
        const [{ queue, today }, cards] = await Promise.all([store.loadQueue(now), store.getAllCards()]);
        const c = queueCounts(queue);
        const scheduled = cards.filter((x) => !x.suspended && x.fsrs.state !== 0 && x.fsrs.due > now);
        setS({ due: c.learning + c.review, fresh: c.fresh, total: c.total, deck: cards.length, next: scheduled.length ? Math.min(...scheduled.map((x) => x.fsrs.due)) : null, reviewedToday: today.total });
      } catch {
        setFailed(true);
      }
    })();
  }, [version]);

  const reviewHref = href(variant === 'knowledge' ? '/review/?tab=cards' : '/review/');
  return (
    <div className="card due-panel">
      <div className="due-panel-head">
        <span className="eyebrow">{variant === 'knowledge' ? 'Flashcards' : 'Review'}</span>
        <Layers size={14} aria-hidden className="text-fg-subtle" />
      </div>
      {failed ? (
        <p className="hint">Review needs browser storage, which is unavailable here.</p>
      ) : !s ? (
        <div className="skeleton h-14 w-full" aria-busy="true" />
      ) : s.deck === 0 ? (
        <>
          <p className="text-ui text-fg">No cards yet.</p>
          <p className="hint">Open a lesson: its key points become flashcards automatically.</p>
        </>
      ) : variant === 'knowledge' ? (
        <>
          <p className="due-panel-number">
            {s.deck} <span>cards in your deck</span>
          </p>
          <a className="btn btn-secondary btn-sm self-start" href={reviewHref}>
            Browse and edit cards <ArrowRight size={13} aria-hidden />
          </a>
        </>
      ) : s.total > 0 ? (
        <>
          <p className="due-panel-number">
            {s.total} <span>{s.total === 1 ? 'card' : 'cards'} due today</span>
          </p>
          <p className="hint">
            {s.due} to review · {s.fresh} new
          </p>
          <a className="btn btn-primary btn-sm self-start" href={reviewHref}>
            Start review <ArrowRight size={13} aria-hidden />
          </a>
        </>
      ) : (
        <>
          <p className="due-panel-number due-panel-done">
            <CalendarCheck size={18} aria-hidden /> <span>All caught up</span>
          </p>
          <p className="hint">
            {s.reviewedToday ? `${s.reviewedToday} reviewed today. ` : ''}
            {s.next ? `Next review ${relativeDay(s.next, Date.now()).toLowerCase()}.` : ''}
          </p>
          <a className="link text-ui" href={reviewHref}>
            Open review
          </a>
        </>
      )}
    </div>
  );
}
