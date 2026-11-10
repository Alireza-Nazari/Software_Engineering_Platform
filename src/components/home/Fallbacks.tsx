/**
 * Dashboard fallbacks rendered only when the owning team's panel is absent from the build
 * (activity heatmap: data; review queue: review). Keeps the dashboard complete on its own.
 * Owner: home.
 */
import { CalendarDays, Flame, RotateCcw } from 'lucide-react';
import { href } from '../../lib/paths';
import { activitySummary, dueSummary, formatMinutes } from './model';
import { useLearner } from './useLearner';
import { PanelHead, SkeletonRows } from './ui';

const DAY_NAMES = ['Mon', '', 'Wed', '', 'Fri', '', ''];

export function ActivityFallback() {
  const state = useLearner();
  const snap = state.status === 'ready' || state.status === 'new' ? state.snapshot : null;
  const sum = activitySummary(snap?.activity ?? [], snap?.now ?? Date.now(), snap?.goalMinutes ?? 45, 20);
  return (
    <div className="card home-panel" aria-labelledby="home-activity-title">
      <PanelHead
        id="home-activity-title"
        icon={<CalendarDays size={15} />}
        title="Activity"
        action={
          snap ? (
            <span className="text-sm text-fg-subtle inline-flex items-center gap-1.5">
              <Flame size={13} aria-hidden="true" /> {sum.streak} day streak · {formatMinutes(sum.weekMinutes)} this week
            </span>
          ) : undefined
        }
      />
      {state.status === 'loading' ? (
        <SkeletonRows rows={2} />
      ) : (
        <>
          <div className="home-heat-wrap">
            <div className="home-heat-days" aria-hidden="true">
              {DAY_NAMES.map((d, i) => (
                <span key={i}>{d}</span>
              ))}
            </div>
            <div className="home-heat" style={{ ['--weeks' as string]: sum.weeks.length }} role="img" aria-label={`Study activity over the last 20 weeks: ${sum.activeDays} active days, current streak ${sum.streak} days.`}>
              {sum.weeks.map((col, w) => (
                <div className="home-heat-col" key={w}>
                  {col.map((c) => (
                    <span key={c.date} className="home-heat-cell" data-level={c.level ?? 'future'} title={c.level === null ? undefined : `${c.date}: ${c.minutes ? formatMinutes(c.minutes) : 'no study'}`} />
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-subtle">
            <span>{state.status === 'new' ? 'Your first study day will appear here.' : `Goal: ${formatMinutes(snap?.goalMinutes ?? 45)} a day`}</span>
            <span className="inline-flex items-center gap-1" aria-hidden="true">
              Less
              {[0, 1, 2, 3, 4].map((l) => (
                <span key={l} className="home-heat-cell" data-level={l} />
              ))}
              More
            </span>
          </div>
        </>
      )}
    </div>
  );
}

export function DueFallback() {
  const state = useLearner();
  const snap = state.status === 'ready' || state.status === 'new' ? state.snapshot : null;
  const due = snap ? dueSummary(snap.flashcards, snap.now, snap.newCardsPerDay) : null;
  const max = due ? Math.max(1, ...due.upcoming) : 1;
  const days = Array.from({ length: 7 }, (_, i) => new Date((snap?.now ?? Date.now()) + (i + 1) * 86_400_000).toLocaleDateString(undefined, { weekday: 'narrow' }));
  return (
    <div className="card home-panel" aria-labelledby="home-due-title">
      <PanelHead id="home-due-title" icon={<RotateCcw size={15} />} title="Today's reviews" />
      {!due ? (
        <SkeletonRows rows={2} />
      ) : snap && snap.flashcards.length === 0 ? (
        <div className="home-empty">
          <p className="font-medium text-fg">No cards yet</p>
          <p>Each lesson's key points become flashcards. Review them here on a spaced schedule so they stick.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="flex items-baseline gap-2">
            <span className="home-big">{due.due}</span>
            <span className="text-ui text-fg-muted">
              due{due.fresh ? ` · ${due.fresh} new` : ''}
            </span>
          </p>
          <div>
            <p className="text-xs text-fg-subtle mb-1.5">Next 7 days</p>
            <div className="home-upcoming" role="img" aria-label={`Upcoming reviews: ${due.upcoming.join(', ')} over the next seven days`}>
              {due.upcoming.map((n, i) => (
                <span key={i} className="home-upcoming-col">
                  <span className="home-upcoming-bar" style={{ ['--h' as string]: `${(n / max) * 100}%` }} data-zero={n === 0 || undefined} title={`${n} cards`} />
                  <span className="home-upcoming-day" aria-hidden="true">{days[i]}</span>
                </span>
              ))}
            </div>
          </div>
          <a className={due.due + due.fresh > 0 ? 'btn btn-primary' : 'btn btn-secondary'} href={href('/review/')}>
            {due.due + due.fresh > 0 ? 'Start review' : 'Open review'}
          </a>
        </div>
      )}
    </div>
  );
}
