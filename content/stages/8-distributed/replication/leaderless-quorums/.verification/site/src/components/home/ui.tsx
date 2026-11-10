/**
 * Small presentational pieces shared by the home islands. Owner: home.
 */
import type { ReactNode } from 'react';
import type { MasteryLevel } from '../../contracts/lesson';
import { BAR_LEVELS, levelLabel, levelRank, type LevelCounts } from './model';

const TRACK: MasteryLevel[] = ['introduced', 'learning', 'practiced', 'proficient', 'mastered'];

/** Five-step mastery track: filled up to the current level, labelled for screen readers. */
export function LevelTrack({ level }: { level: MasteryLevel }) {
  const r = levelRank(level);
  return (
    <div className="home-track" role="img" aria-label={`Mastery: ${levelLabel(level)} (${Math.max(0, r)} of 5)`}>
      {TRACK.map((l) => (
        <span key={l} className="home-track-step" data-on={levelRank(l) <= r ? 'true' : undefined} title={levelLabel(l)} />
      ))}
    </div>
  );
}

/** Horizontal stacked bar of mastery levels (sequential shades of the stage accent). */
export function MasteryBar({ counts, label }: { counts: LevelCounts; label: string }) {
  const parts = BAR_LEVELS.map((l) => ({ l, n: counts.counts[l] })).filter((p) => p.n > 0);
  const summary = parts.length ? parts.map((p) => `${p.n} ${levelLabel(p.l).toLowerCase()}`).join(', ') : 'nothing started';
  return (
    <div className="home-mbar" role="img" aria-label={`${label}: ${summary} of ${counts.total} lessons`}>
      {parts.map((p) => (
        <span key={p.l} className="home-mbar-seg" data-level={p.l} style={{ ['--w' as string]: `${(p.n / counts.total) * 100}%` }} title={`${levelLabel(p.l)}: ${p.n}`} />
      ))}
    </div>
  );
}

export function MasteryLegend() {
  return (
    <ul className="home-legend" aria-label="Mastery levels">
      {BAR_LEVELS.map((l) => (
        <li key={l}>
          <span className="home-legend-swatch" data-level={l} aria-hidden="true" />
          {levelLabel(l)}
        </li>
      ))}
    </ul>
  );
}

export function PanelHead({ icon, title, action, id }: { icon: ReactNode; title: string; action?: ReactNode; id?: string }) {
  return (
    <div className="home-panel-head">
      <h2 className="home-panel-title" id={id}>
        <span className="home-panel-icon" aria-hidden="true">
          {icon}
        </span>
        {title}
      </h2>
      {action}
    </div>
  );
}

export function SkeletonRows({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="skeleton block h-8 w-8 shrink-0" />
          <span className="flex flex-1 flex-col gap-1.5">
            <span className="skeleton block h-3.5 w-3/5" />
            <span className="skeleton block h-3 w-4/5" />
          </span>
        </div>
      ))}
    </div>
  );
}

const rtf = typeof Intl !== 'undefined' && 'RelativeTimeFormat' in Intl ? new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }) : null;

export function relativeTime(t: number, now: number): string {
  const s = Math.round((t - now) / 1000);
  const abs = Math.abs(s);
  const fmt = (v: number, u: Intl.RelativeTimeFormatUnit) => (rtf ? rtf.format(v, u) : `${Math.abs(v)} ${u}${Math.abs(v) === 1 ? '' : 's'} ago`);
  if (abs < 60) return rtf ? rtf.format(0, 'second') : 'just now';
  if (abs < 3600) return fmt(Math.round(s / 60), 'minute');
  if (abs < 86_400) return fmt(Math.round(s / 3600), 'hour');
  if (abs < 86_400 * 30) return fmt(Math.round(s / 86_400), 'day');
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
