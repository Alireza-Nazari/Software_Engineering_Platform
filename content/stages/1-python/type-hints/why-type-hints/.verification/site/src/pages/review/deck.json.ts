/**
 * /review/deck.json — every lesson flashcard (key points + extra cards) with build-time HTML.
 * The review page fetches it to add cards from studied lessons and to render lesson cards.
 * Static and cacheable, so it works offline once cached. OWNER: review.
 */
import type { APIRoute } from 'astro';
import { getDeck } from '../../lib/review/catalog';

export const GET: APIRoute = async () => {
  const deck = await getDeck();
  return new Response(JSON.stringify(deck), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
