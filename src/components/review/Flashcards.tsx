/**
 * Flashcards preview island: flip through the lesson's cards (key-point cards + extras).
 * OWNER: review — replace in place; keep FlashcardsIslandProps. The real scheduling UI lives
 * on /review; this component may add "Add to review" once the FSRS store exists.
 */
import { useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import type { FlashcardsIslandProps } from '../../contracts/islands';

export default function Flashcards({ cards }: FlashcardsIslandProps) {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  if (!cards.length) return <p className="hint">No flashcards for this lesson yet.</p>;
  const card = cards[i]!;
  const go = (d: number) => {
    setI((x) => (x + d + cards.length) % cards.length);
    setFlipped(false);
  };
  return (
    <section className="flashcards not-prose" aria-label="Flashcards" aria-roledescription="carousel">
      <button type="button" className="flashcard" data-flipped={flipped} onClick={() => setFlipped(!flipped)} aria-label={flipped ? 'Show question' : 'Show answer'}>
        <span className="eyebrow">{flipped ? 'Answer' : 'Question'}</span>
        <span className="flashcard-text" dangerouslySetInnerHTML={{ __html: flipped ? card.backHtml : card.frontHtml }} />
        <span className="hint flashcard-flip">
          <RefreshCw size={12} aria-hidden /> {flipped ? 'Show question' : 'Show answer'}
        </span>
      </button>
      <div className="flashcards-nav">
        <button type="button" className="icon-btn icon-btn-sm" onClick={() => go(-1)} aria-label="Previous card">
          <ChevronLeft size={16} aria-hidden />
        </button>
        <span className="code-chip" aria-live="polite">
          {i + 1} / {cards.length}
        </span>
        <button type="button" className="icon-btn icon-btn-sm" onClick={() => go(1)} aria-label="Next card">
          <ChevronRight size={16} aria-hidden />
        </button>
      </div>
    </section>
  );
}
