/**
 * Mastery badge in the lesson header (SPEC 10.1 levels).
 * OWNER: data — replace in place; keep LessonSlotProps. Foundation minimal version reads the
 * cached level from the progress row (the mastery engine will compute it from evidence).
 */
import { useEffect, useState } from 'react';
import type { LessonSlotProps } from '../../contracts/islands';
import { MASTERY_LABELS, type MasteryLevel } from '../../contracts/lesson';

const ORDER: MasteryLevel[] = ['none', 'introduced', 'learning', 'practiced', 'proficient', 'mastered'];

export default function LessonStatus({ lessonId }: LessonSlotProps) {
  const [level, setLevel] = useState<MasteryLevel | null>(null);
  useEffect(() => {
    import('../../lib/db')
      .then(({ getProgress }) => getProgress(lessonId))
      .then((p) => setLevel(p?.level ?? 'none'))
      .catch(() => setLevel('none'));
  }, [lessonId]);
  const idx = level ? ORDER.indexOf(level) : 0;
  return (
    <span className="mastery-badge" data-level={level ?? 'none'} title="Mastery is computed from quiz, exercise and review evidence, never from page views.">
      <span className="mastery-pips" aria-hidden>
        {ORDER.slice(1).map((l, i) => (
          <span key={l} data-on={i < idx} />
        ))}
      </span>
      <span>{level ? MASTERY_LABELS[level] : 'Mastery'}</span>
    </span>
  );
}
