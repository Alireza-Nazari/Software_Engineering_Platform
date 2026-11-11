/**
 * Hook: the state of one lesson's cards in the learner's deck, with add/remove actions.
 * When "add cards from lessons I open" is on (default), opening the lesson adds its cards
 * (unless the learner removed them before). OWNER: review.
 */
import { useCallback, useEffect, useState } from 'react';
import type { RenderedCard } from '../../contracts/islands';
import type { CardSeed } from '../../lib/srs/types';
import { loadSrsStore, useDeckVersion } from './shared';

export interface LessonDeckState {
  status: 'loading' | 'ready' | 'unavailable';
  inDeck: number;
  removed: number;
  fresh: number;
  due: number;
  nextDue: number | null;
  autoAdd: boolean;
  justAdded: boolean;
}

export function seedsFromRendered(lessonId: string, cards: RenderedCard[]): CardSeed[] {
  return cards.map((c) => ({ id: c.id, lessonId, front: c.front, back: c.back, tags: c.fromKeyPoint ? ['key-point'] : [] }));
}

export function useLessonDeck(lessonId: string, cards: RenderedCard[], { autoSync = true }: { autoSync?: boolean } = {}) {
  const version = useDeckVersion();
  const [state, setState] = useState<LessonDeckState>({ status: 'loading', inDeck: 0, removed: 0, fresh: 0, due: 0, nextDue: null, autoAdd: true, justAdded: false });

  const read = useCallback(async (justAdded = false) => {
    const store = await loadSrsStore();
    const [records, settings] = await Promise.all([store.getLessonCards(lessonId), store.getReviewSettings()]);
    const ids = new Set(cards.map((c) => c.id));
    const mine = records.filter((r) => ids.has(r.id));
    const live = mine.filter((r) => !r.deletedAt);
    const now = Date.now();
    const scheduled = live.filter((r) => r.fsrs.state !== 0 && !r.suspended);
    return {
      status: 'ready' as const,
      inDeck: live.length,
      removed: mine.length - live.length,
      fresh: live.filter((r) => r.fsrs.state === 0).length,
      due: scheduled.filter((r) => r.fsrs.due <= now).length,
      nextDue: scheduled.length ? Math.min(...scheduled.map((r) => r.fsrs.due)) : null,
      autoAdd: settings.autoAddCards,
      justAdded,
      store,
    };
  }, [lessonId, cards]);

  useEffect(() => {
    if (!cards.length) return;
    let alive = true;
    (async () => {
      try {
        let s = await read();
        const seeds = seedsFromRendered(lessonId, cards);
        if (autoSync) {
          if (s.autoAdd && s.removed === 0 && s.inDeck < cards.length) {
            const r = await s.store.syncLessonCards(seeds);
            if (r.added) s = await read(true);
          } else if (s.inDeck > 0) {
            await s.store.refreshLessonCards(seeds);
          }
        }
        if (alive) {
          const { store: _s, ...rest } = s;
          setState((prev) => ({ ...rest, justAdded: rest.justAdded || prev.justAdded }));
        }
      } catch {
        if (alive) setState((p) => ({ ...p, status: 'unavailable' }));
      }
    })();
    return () => {
      alive = false;
    };
    // `version` re-reads after changes made elsewhere on the page.
  }, [lessonId, cards, read, autoSync, version]);

  const add = useCallback(async () => {
    const store = await loadSrsStore();
    await store.restoreLessonCards(lessonId);
    await store.syncLessonCards(seedsFromRendered(lessonId, cards));
  }, [lessonId, cards]);

  const remove = useCallback(async () => {
    const store = await loadSrsStore();
    await store.removeLessonCards(lessonId);
  }, [lessonId]);

  return { state, add, remove };
}
