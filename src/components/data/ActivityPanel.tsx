/**
 * Dashboard panel: today's minutes against the daily goal, streaks, weekly time and a
 * 26-week activity heatmap. Mounted by src/panels/dashboard/20-data-activity.astro. Owner: data.
 */
import { useMemo } from 'react';
import { Flame, Target, Clock } from 'lucide-react';
import { href } from '../../lib/paths';
import type { ActivityRecord } from '../../lib/db/schema';
import type { ActivityStats } from '../../lib/progress/stats';
import { heatmap } from '../../lib/progress/stats';
import { useStoreQuery, formatMinutes } from './hooks';
import './data.css';
import './data-pages.css';

type Data = ActivityStats & { goalMinutes: number; rows: ActivityRecord[] };
const WEEKS = 26;
const DAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', ''];

export default function ActivityPanel() {
  const [state] = useStoreQuery<Data>(() => import('../../lib/progress').then(({ getActivitySummary }) => getActivitySummary(WEEKS * 7 + 7)), [], (d) => d.table === 'activity' || d.table === 'settings');

  const cols = useMemo(() => (state.status === 'ready' ? heatmap(state.data.rows, Date.now(), state.data.goalMinutes, WEEKS) : []), [state]);

  if (state.status === 'loading')
    return (
      <div className="card da-card" aria-busy="true">
        <div className="skeleton h-5 w-32" />
        <div className="skeleton h-28 w-full" />
      </div>
    );
  if (state.status === 'error')
    return (
      <div className="card da-card">
        <p className="eyebrow">Activity</p>
        <p className="hint" role="alert">
          Activity is unavailable because this browser blocks on-device storage.
        </p>
      </div>
    );

  const s = state.data;
  const goalPct = Math.min(100, (s.todayMinutes / Math.max(1, s.goalMinutes)) * 100);
  const months: { col: number; label: string }[] = [];
  cols.forEach((c, i) => {
    const d = new Date(`${c[0].date}T12:00:00`);
    const prev = i > 0 ? new Date(`${cols[i - 1][0].date}T12:00:00`) : null;
    if (prev && prev.getMonth() === d.getMonth()) return;
    // Skip a label that would collide with the previous one (partial first month).
    if (months.length && i - months[months.length - 1].col < 3) months.pop();
    months.push({ col: i, label: d.toLocaleDateString(undefined, { month: 'short' }) });
  });

  return (
    <div className="card da-card">
      <div className="da-head">
        <p className="eyebrow">Activity</p>
        <a className="link text-sm" href={href('/settings/#learning')}>
          Daily goal: {s.goalMinutes} min
        </a>
      </div>
      <div className="da-stats">
        <div className="da-stat">
          <span className="da-stat-icon" aria-hidden>
            <Target size={16} />
          </span>
          <div>
            <p className="da-stat-value">
              {Math.round(s.todayMinutes)}
              <span className="da-stat-unit"> / {s.goalMinutes} min</span>
            </p>
            <p className="hint">Today</p>
            <div className="progress da-goal" role="progressbar" aria-label="Daily goal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(goalPct)}>
              <span style={{ '--value': `${goalPct}%` } as React.CSSProperties} />
            </div>
          </div>
        </div>
        <div className="da-stat">
          <span className="da-stat-icon" aria-hidden>
            <Flame size={16} />
          </span>
          <div>
            <p className="da-stat-value">
              {s.currentStreak}
              <span className="da-stat-unit"> day{s.currentStreak === 1 ? '' : 's'}</span>
            </p>
            <p className="hint">Streak · best {s.longestStreak}</p>
          </div>
        </div>
        <div className="da-stat">
          <span className="da-stat-icon" aria-hidden>
            <Clock size={16} />
          </span>
          <div>
            <p className="da-stat-value">{formatMinutes(s.weekMinutes)}</p>
            <p className="hint">Last 7 days · goal met {s.weekGoalDays}×</p>
          </div>
        </div>
      </div>

      <figure className="da-heat-wrap">
        <div className="da-heat" role="img" aria-label={`Activity over the last ${WEEKS} weeks: ${s.activeDays} active days, ${formatMinutes(s.totalMinutes)} in total.`}>
          <div className="da-heat-months" aria-hidden>
            {months.map((m) => (
              <span key={m.col} style={{ '--col': m.col + 2 } as React.CSSProperties}>
                {m.label}
              </span>
            ))}
          </div>
          <div className="da-heat-days" aria-hidden>
            {DAY_LABELS.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="da-heat-grid" aria-hidden>
            {cols.map((col, i) => (
              <div key={i} className="da-heat-col">
                {col.map((c) => (
                  <span key={c.date} className="da-cell" data-level={c.level} data-future={c.future || undefined} title={c.future ? undefined : `${c.date}: ${Math.round(c.minutes)} min`} />
                ))}
              </div>
            ))}
          </div>
        </div>
        <figcaption className="da-legend">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((l) => (
            <span key={l} className="da-cell" data-level={l} aria-hidden />
          ))}
          <span>Goal met</span>
        </figcaption>
      </figure>
      {s.activeDays === 0 && <p className="hint">Your first study session will appear here. Time only counts while you actively read or practice.</p>}
    </div>
  );
}
