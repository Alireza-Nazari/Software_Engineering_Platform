/**
 * Invisible lesson tracker: records the "opened" evidence (with what the lesson contains, so
 * the mastery engine knows how many exercises must pass), ACTIVE time on task, the furthest
 * scroll position and the sections reached. Time only counts while the tab is visible and the
 * learner interacted in the last two minutes, so a page left open overnight earns nothing.
 * OWNER: data. Contract: LessonSlotProps (src/contracts/islands.ts).
 */
import { useEffect } from 'react';
import type { LessonSlotProps } from '../../contracts/islands';

const IDLE_MS = 120_000;
const TICK_MS = 5_000;
const FLUSH_MS = 60_000;

export default function LessonTracker({ lessonId, counts, sections }: LessonSlotProps) {
  useEffect(() => {
    let alive = true;
    let activeMs = 0;
    let lastInput = Date.now();
    let lastTick = Date.now();
    let maxScroll = 0;
    const seen = new Set<string>();
    let dirtyReading = false;

    const db = import('../../lib/db');
    const progress = import('../../lib/progress');
    db.then(({ touchLesson }) => touchLesson(lessonId, { quiz: counts.quiz, exercises: counts.exercises, cards: counts.cards })).catch(() => undefined);

    const onInput = () => {
      lastInput = Date.now();
    };
    const tick = () => {
      const t = Date.now();
      const dt = Math.min(t - lastTick, TICK_MS * 2);
      lastTick = t;
      if (document.visibilityState === 'visible' && t - lastInput < IDLE_MS) activeMs += dt;
    };

    const flush = (final = false) => {
      tick();
      let minutes = Math.floor(activeMs / 60_000);
      // On leaving, round a remainder of 30 s or more up to a minute.
      if (final && activeMs - minutes * 60_000 >= 30_000) minutes += 1;
      if (minutes > 0) {
        activeMs = Math.max(0, activeMs - minutes * 60_000);
        progress.then(({ addTimeOnTask }) => addTimeOnTask(lessonId, minutes)).catch(() => undefined);
      }
      if (dirtyReading) {
        dirtyReading = false;
        progress.then(({ updateReading }) => updateReading(lessonId, { maxScroll, sections: [...seen] })).catch(() => undefined);
      }
    };

    const onScroll = () => {
      onInput();
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const r = max > 0 ? window.scrollY / max : 1;
      if (r > maxScroll + 0.02) {
        maxScroll = Math.min(1, r);
        dirtyReading = true;
      }
    };

    // Sections reached: an h2 that has scrolled into the top 60% of the viewport.
    const ids = new Set(sections.map((s) => s.id));
    const io =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(
            (entries) => {
              for (const e of entries)
                if (e.isIntersecting && ids.has(e.target.id) && !seen.has(e.target.id)) {
                  seen.add(e.target.id);
                  dirtyReading = true;
                }
            },
            { rootMargin: '0px 0px -40% 0px' },
          )
        : null;
    document.querySelectorAll('#lesson-content h2[id]').forEach((h) => io?.observe(h));

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush(true);
      else {
        lastTick = Date.now();
        lastInput = Date.now();
      }
    };
    const onHide = () => flush(true);

    const tickTimer = window.setInterval(tick, TICK_MS);
    const flushTimer = window.setInterval(() => alive && flush(false), FLUSH_MS);
    const opts = { passive: true } as const;
    window.addEventListener('scroll', onScroll, opts);
    window.addEventListener('pointerdown', onInput, opts);
    window.addEventListener('pointermove', onInput, opts);
    window.addEventListener('keydown', onInput, opts);
    window.addEventListener('wheel', onInput, opts);
    window.addEventListener('touchstart', onInput, opts);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onHide);
    return () => {
      alive = false;
      flush(true);
      io?.disconnect();
      window.clearInterval(tickTimer);
      window.clearInterval(flushTimer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointerdown', onInput);
      window.removeEventListener('pointermove', onInput);
      window.removeEventListener('keydown', onInput);
      window.removeEventListener('wheel', onInput);
      window.removeEventListener('touchstart', onInput);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onHide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId]);
  return null;
}
