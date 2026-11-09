/**
 * Invisible lesson tracker: records "opened" evidence and active time on task.
 * OWNER: data — replace in place; keep LessonSlotProps. Mounted client:idle on every
 * written lesson page. Foundation minimal version: open event + visible-time minutes.
 */
import { useEffect } from 'react';
import type { LessonSlotProps } from '../../contracts/islands';

export default function LessonTracker({ lessonId }: LessonSlotProps) {
  useEffect(() => {
    let active = 0;
    let since = document.visibilityState === 'visible' ? Date.now() : 0;
    import('../../lib/db').then(({ touchLesson }) => touchLesson(lessonId)).catch(() => undefined);
    const flush = () => {
      if (since) active += Date.now() - since;
      since = document.visibilityState === 'visible' ? Date.now() : 0;
      if (active < 60_000) return;
      const minutes = Math.floor(active / 60_000);
      active -= minutes * 60_000;
      import('../../lib/db')
        .then(async ({ getDB, recordEvidence, bumpActivity }) => {
          await recordEvidence(lessonId, 'time', minutes);
          await bumpActivity({ minutes });
          const db = getDB();
          const p = await db.progress.get(lessonId);
          if (p) await db.progress.put({ ...p, timeOnTaskMs: p.timeOnTaskMs + minutes * 60_000, updatedAt: Date.now() });
        })
        .catch(() => undefined);
    };
    const timer = window.setInterval(flush, 30_000);
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('pagehide', flush);
    };
  }, [lessonId]);
  return null;
}
