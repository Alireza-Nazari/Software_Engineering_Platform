/**
 * Renders one side of a card: build-time HTML for unedited lesson cards, the safe
 * mini-Markdown renderer for learner text (custom and edited cards). OWNER: review.
 */
import type { FlashcardRecord } from '../../../lib/db/schema';
import { renderCardMarkdown } from '../../../lib/srs/markdown';
import type { DeckCard } from '../../../lib/srs/types';

export function cardHtml(card: FlashcardRecord, side: 'front' | 'back', deckCard?: DeckCard): string {
  if (card.source === 'lesson' && !card.edited && deckCard && deckCard[side] === card[side]) {
    return side === 'front' ? deckCard.frontHtml : deckCard.backHtml;
  }
  return renderCardMarkdown(card[side]);
}

export default function CardFace({ card, side, deckCard, className }: { card: FlashcardRecord; side: 'front' | 'back'; deckCard?: DeckCard; className?: string }) {
  return <div className={`card-face ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: cardHtml(card, side, deckCard) }} />;
}
