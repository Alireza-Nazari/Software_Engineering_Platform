/**
 * One-line status of a lesson's cards in the review deck, with the relevant action.
 * Used by the Flashcards island and the lesson-end panel. OWNER: review.
 */
import { useState } from 'react';
import { CalendarClock, Check, Layers, Loader2, Minus, Plus } from 'lucide-react';
import type { RenderedCard } from '../../contracts/islands';
import { href } from '../../lib/paths';
import { relativeDay } from '../../lib/srs/format';
import { useLessonDeck } from './useLessonDeck';

export default function DeckStatus({ lessonId, cards, compact = false }: { lessonId: string; cards: RenderedCard[]; compact?: boolean }) {
  const { state, add, remove } = useLessonDeck(lessonId, cards);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };
  if (!cards.length) return null;
  if (state.status === 'loading') {
    return (
      <div className="deck-status" aria-busy="true">
        <span className="skeleton h-4 w-48" />
      </div>
    );
  }
  if (state.status === 'unavailable') {
    return (
      <div className="deck-status">
        <span className="hint">Spaced review needs browser storage, which is unavailable here (private window or blocked storage).</span>
      </div>
    );
  }
  const reviewHref = href('/review/');
  const inDeck = state.inDeck > 0;
  return (
    <div className="deck-status" data-in-deck={inDeck}>
      <span className="deck-status-icon" aria-hidden>
        {inDeck ? <Check size={14} /> : <Layers size={14} />}
      </span>
      <span className="deck-status-text" role="status">
        {inDeck ? (
          <>
            <strong className="font-medium text-fg">
              {state.inDeck} of {cards.length} cards in your review deck
            </strong>
            <span className="hint">
              {state.justAdded && !compact ? 'Added just now. ' : ''}
              {state.due > 0 ? `${state.due} due now` : state.fresh > 0 ? `${state.fresh} new, introduced a few per day` : state.nextDue ? `Next review ${relativeDay(state.nextDue, Date.now()).toLowerCase()}` : ''}
            </span>
          </>
        ) : (
          <>
            <strong className="font-medium text-fg">
              {cards.length} {cards.length === 1 ? 'card' : 'cards'} from this lesson
            </strong>
            <span className="hint">{state.removed > 0 ? 'You removed them from your deck.' : 'Add them to review them on an expanding schedule.'}</span>
          </>
        )}
      </span>
      <span className="deck-status-actions">
        {inDeck ? (
          <>
            {state.due > 0 ? (
              <a className="btn btn-primary btn-sm" href={reviewHref}>
                <CalendarClock size={13} aria-hidden /> Review now
              </a>
            ) : (
              <a className="btn btn-secondary btn-sm" href={reviewHref}>
                Open review
              </a>
            )}
            {!compact && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(remove)} title="Remove this lesson's cards from your deck">
                <Minus size={13} aria-hidden /> Remove
              </button>
            )}
          </>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => run(add)}>
            {busy ? <Loader2 size={13} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Plus size={13} aria-hidden />} Add to review
          </button>
        )}
      </span>
    </div>
  );
}
