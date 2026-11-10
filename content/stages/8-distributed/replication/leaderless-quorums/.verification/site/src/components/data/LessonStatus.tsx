/**
 * Mastery badge in the lesson header (SPEC 10.1). The level is computed from evidence by the
 * mastery engine, never from page views; pressing the badge explains it (what counts, what is
 * missing for the next level). Updates live when a quiz, exercise or review is saved.
 * OWNER: data. Contract: LessonSlotProps.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { LessonSlotProps } from '../../contracts/islands';
import { MASTERY_LABELS } from '../../contracts/lesson';
import type { MasteryResult } from '../../lib/mastery';
import { useStoreQuery } from './hooks';
import { MasteryLadder, MasteryPips } from './MasteryLadder';
import './data.css';

export default function LessonStatus({ lessonId }: LessonSlotProps) {
  const [state] = useStoreQuery<MasteryResult>(
    () => import('../../lib/progress').then(({ getMastery }) => getMastery(lessonId)),
    [lessonId],
    (d) => !d.lessonId || d.lessonId === lessonId,
  );
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const popId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const result = state.status === 'ready' ? state.data : null;
  const level = result?.level ?? 'none';
  const label = state.status === 'loading' ? 'Mastery' : state.status === 'error' ? 'Mastery unavailable' : MASTERY_LABELS[level];

  return (
    <div className="dm-status" ref={wrap}>
      <button
        ref={button}
        type="button"
        className="mastery-badge dm-status-btn"
        data-level={level}
        aria-expanded={open}
        aria-controls={popId}
        aria-label={`Mastery: ${label}. Show how it is computed`}
        onClick={() => setOpen((o) => !o)}
        disabled={state.status !== 'ready'}
      >
        <MasteryPips level={level} />
        <span>{label}</span>
        {result?.decayed && <span className="dm-status-flag" aria-hidden />}
        <ChevronDown size={12} aria-hidden className="dm-status-chev" />
      </button>
      {open && result && (
        <div className="dm-popover" id={popId} role="dialog" aria-label="How your mastery is computed">
          <p className="dm-popover-title">Mastery is earned, not viewed</p>
          <p className="hint">Computed from quiz, exercise, checklist and review evidence on this device. Opening the page alone never raises it.</p>
          <MasteryLadder result={result} compact />
        </div>
      )}
    </div>
  );
}
