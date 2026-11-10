/**
 * Small React hooks shared by the data team's islands. Every store access goes through a
 * dynamic import() so pages ship Dexie only when an island actually runs. Owner: data.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { DataChangeDetail } from '../../lib/db';

export type LoadState<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; error: string };

/**
 * Load data from the store and reload whenever learner data changes (this tab or another).
 * `filter` limits reloads to relevant changes (e.g. one lesson's notes).
 */
export function useStoreQuery<T>(load: () => Promise<T>, deps: unknown[], filter?: (d: DataChangeDetail) => boolean): [LoadState<T>, () => void] {
  const [state, setState] = useState<LoadState<T>>({ status: 'loading' });
  const loadRef = useRef(load);
  loadRef.current = load;
  const filterRef = useRef(filter);
  filterRef.current = filter;
  const seq = useRef(0);

  const run = useCallback(() => {
    const my = ++seq.current;
    loadRef
      .current()
      .then((data) => my === seq.current && setState({ status: 'ready', data }))
      .catch((e: unknown) => my === seq.current && setState({ status: 'error', error: e instanceof Error ? e.message : String(e) }));
  }, []);

  useEffect(() => {
    run();
    let off: (() => void) | undefined;
    let alive = true;
    import('../../lib/db')
      .then(({ onDataChange }) => {
        if (!alive) return;
        off = onDataChange((d) => {
          if (d.table === '*' || !filterRef.current || filterRef.current(d)) run();
        });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      off?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return [state, run];
}

/** Human-friendly relative time ("just now", "5 min ago", "3 days ago", or a date). */
export function relativeTime(t: number, now: number = Date.now()): string {
  const s = Math.round((now - t) / 1000);
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} day${d === 1 ? '' : 's'} ago`;
  return new Date(t).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  const v = n / 1024 ** i;
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

export function formatMinutes(min: number): string {
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

/** Announce a message politely to screen readers through a shared live region. */
export function announce(message: string): void {
  if (typeof document === 'undefined') return;
  let region = document.getElementById('sea-data-live');
  if (!region) {
    region = document.createElement('div');
    region.id = 'sea-data-live';
    region.className = 'sr-only';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    document.body.append(region);
  }
  region.textContent = '';
  window.setTimeout(() => {
    if (region) region.textContent = message;
  }, 30);
}
