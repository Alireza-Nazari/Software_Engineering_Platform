/**
 * Flashcards island (MDX <Flashcards />): flip through a lesson's cards, plus the card's
 * status in the review deck. Scheduling and grading live on /review.
 * OWNER: review — keeps FlashcardsIslandProps.
 * Keyboard: Space/Enter flips (button), Left/Right arrows move between cards.
 */
import { useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import type { FlashcardsIslandProps } from '../../contracts/islands';
import DeckStatus from './DeckStatus';
import './review.css';

export default function Flashcards({ lessonId, cards }: FlashcardsIslandProps) {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  if (!cards.length) {
    return (
      <div className="quiz not-prose quiz-empty">
        <p className="font-medium text-fg">No flashcards for this lesson yet.</p>
        <p className="hint">Key points and cards live in flashcards.yaml beside the lesson.</p>
      </div>
    );
  }
  const card = cards[i]!;
  const go = (d: number) => {
    setI((x) => (x + d + cards.length) % cards.length);
    setFlipped(false);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') (e.preventDefault(), go(1));
    if (e.key === 'ArrowLeft') (e.preventDefault(), go(-1));
  };
  return (
    <section className="flashcards not-prose" aria-label="Flashcards" aria-roledescription="carousel" onKeyDown={onKey}>
      <div className="flashcards-stage" aria-live="polite">
        <button type="button" className="flashcard" data-flipped={flipped} onClick={() => setFlipped(!flipped)} aria-label={`Card ${i + 1} of ${cards.length}, ${flipped ? 'answer' : 'question'}. Press to ${flipped ? 'show the question' : 'reveal the answer'}.`}>
          <span className="eyebrow">{flipped ? 'Answer' : 'Question'}</span>
          <span className="flashcard-text" dangerouslySetInnerHTML={{ __html: flipped ? card.backHtml : card.frontHtml }} />
          <span className="hint flashcard-flip">
            <RefreshCw size={12} aria-hidden /> {flipped ? 'Show question' : 'Reveal answer'}
          </span>
        </button>
      </div>
      <div className="flashcards-nav">
        <button type="button" className="icon-btn icon-btn-sm" onClick={() => go(-1)} aria-label="Previous card">
          <ChevronLeft size={16} aria-hidden />
        </button>
        <span className="code-chip">
          {i + 1} / {cards.length}
        </span>
        <button type="button" className="icon-btn icon-btn-sm" onClick={() => go(1)} aria-label="Next card">
          <ChevronRight size={16} aria-hidden />
        </button>
      </div>
      <DeckStatus lessonId={lessonId} cards={cards} />
    </section>
  );
}
