/**
 * React hook that replays an operation's frames: step forward/back, jump, play/pause, speed,
 * keyboard shortcuts. The "committed" state is always the LAST frame of the current operation,
 * so the next operation starts from the finished structure even while the learner is
 * reviewing an earlier step.
 * Owner: lab-ds.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { Frame, Op } from './trace';

export type Speed = 'slow' | 'normal' | 'fast';
export const SPEED_MS: Record<Speed, number> = { slow: 1600, normal: 900, fast: 380 };

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const on = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return reduced;
}

export interface LogEntry {
  id: number;
  label: string;
  steps: number;
}

export interface TraceApi<S> {
  label: string;
  frames: Frame<S>[];
  index: number;
  frame: Frame<S>;
  /** State after the current operation completes (start point for the next operation). */
  committed: S;
  playing: boolean;
  speed: Speed;
  autoplay: boolean;
  log: LogEntry[];
  atStart: boolean;
  atEnd: boolean;
  run: (op: Op<S>) => void;
  go: (i: number) => void;
  next: () => void;
  prev: () => void;
  first: () => void;
  last: () => void;
  toggle: () => void;
  setSpeed: (s: Speed) => void;
  setAutoplay: (on: boolean) => void;
  /** Replace everything with a fresh state (clears the log). */
  reset: (state: S, title?: string, detail?: string) => void;
  /** Attach to the explorer root: ←/→ step, Home/End jump, P play/pause. */
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
}

interface Inner<S> {
  label: string;
  frames: Frame<S>[];
  index: number;
}

let logSeq = 0;

/** `initialOp` starts the explorer on a ready-made trace (paused at step 1) instead of a single frame. */
export function useTrace<S>(initial: S, initialTitle = 'Ready.', initialDetail?: string, initialOp?: Op<S>): TraceApi<S> {
  const reduced = usePrefersReducedMotion();
  const [inner, setInner] = useState<Inner<S>>(() => (initialOp && initialOp.frames.length ? { label: initialOp.label, frames: initialOp.frames, index: 0 } : { label: 'start', frames: [{ state: initial, title: initialTitle, detail: initialDetail }], index: 0 }));
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>('normal');
  const [autoplayPref, setAutoplayPref] = useState<boolean | null>(null);
  const [log, setLog] = useState<LogEntry[]>([]);
  const autoplay = autoplayPref ?? !reduced;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { frames, index, label } = inner;
  const atEnd = index >= frames.length - 1;
  const atStart = index <= 0;

  useEffect(() => {
    if (!playing) return;
    if (atEnd) {
      setPlaying(false);
      return;
    }
    timer.current = setTimeout(() => setInner((s) => ({ ...s, index: Math.min(s.index + 1, s.frames.length - 1) })), SPEED_MS[speed]);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [playing, index, atEnd, speed]);

  const run = useCallback(
    (op: Op<S>) => {
      if (op.frames.length === 0) return;
      setInner({ label: op.label, frames: op.frames, index: 0 });
      setLog((l) => [{ id: ++logSeq, label: op.label, steps: op.frames.length }, ...l].slice(0, 12));
      setPlaying(autoplay && op.frames.length > 1);
    },
    [autoplay],
  );

  const go = useCallback((i: number) => {
    setPlaying(false);
    setInner((s) => ({ ...s, index: Math.max(0, Math.min(i, s.frames.length - 1)) }));
  }, []);
  const step = useCallback((d: number) => {
    setPlaying(false);
    setInner((s) => ({ ...s, index: Math.max(0, Math.min(s.index + d, s.frames.length - 1)) }));
  }, []);
  const next = useCallback(() => step(1), [step]);
  const prev = useCallback(() => step(-1), [step]);
  const first = useCallback(() => go(0), [go]);
  const last = useCallback(() => go(frames.length - 1), [go, frames.length]);
  const toggle = useCallback(() => {
    if (playing) setPlaying(false);
    else {
      if (atEnd) setInner((s) => ({ ...s, index: 0 }));
      setPlaying(frames.length > 1);
    }
  }, [playing, atEnd, frames.length]);

  const reset = useCallback((state: S, title = 'Reset.', detail?: string) => {
    setPlaying(false);
    setInner({ label: 'reset', frames: [{ state, title, detail }], index: 0 });
    setLog([]);
  }, []);

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      const t = e.target as HTMLElement;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (t.closest('input, select, textarea, [contenteditable="true"], [data-lab-scroll]')) return;
      switch (e.key) {
        case 'ArrowRight':
          e.preventDefault();
          next();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          prev();
          break;
        case 'Home':
          e.preventDefault();
          first();
          break;
        case 'End':
          e.preventDefault();
          last();
          break;
        case 'p':
        case 'P':
          e.preventDefault();
          toggle();
          break;
        default:
      }
    },
    [next, prev, first, last, toggle],
  );

  const frame = frames[index] ?? frames[frames.length - 1]!;
  const committed = frames[frames.length - 1]!.state;

  return useMemo(
    () => ({
      label,
      frames,
      index,
      frame,
      committed,
      playing,
      speed,
      autoplay,
      log,
      atStart,
      atEnd,
      run,
      go,
      next,
      prev,
      first,
      last,
      toggle,
      setSpeed,
      setAutoplay: (on: boolean) => setAutoplayPref(on),
      reset,
      onKeyDown,
    }),
    [label, frames, index, frame, committed, playing, speed, autoplay, log, atStart, atEnd, run, go, next, prev, first, last, toggle, reset, onKeyDown],
  );
}
