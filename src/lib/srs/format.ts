/** Human-readable intervals and dates for the review UI. Pure. OWNER: review. */

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Compact interval label: "<1m", "10m", "3h", "4d", "2.5mo", "1.2y". */
export function formatInterval(ms: number): string {
  if (ms < MIN) return '<1m';
  if (ms < HOUR) return `${Math.round(ms / MIN)}m`;
  if (ms < DAY) return `${Math.round(ms / HOUR)}h`;
  const days = ms / DAY;
  if (days < 30) return `${Math.round(days)}d`;
  if (days < 365) return `${trim(days / 30)}mo`;
  return `${trim(days / 365)}y`;
}

/** Spoken form for screen readers: "in 10 minutes", "in 4 days". */
export function describeInterval(ms: number): string {
  if (ms < MIN) return 'in less than a minute';
  const unit = (n: number, w: string) => `in ${n} ${w}${n === 1 ? '' : 's'}`;
  if (ms < HOUR) return unit(Math.round(ms / MIN), 'minute');
  if (ms < DAY) return unit(Math.round(ms / HOUR), 'hour');
  const days = ms / DAY;
  if (days < 30) return unit(Math.round(days), 'day');
  if (days < 365) return `in ${trim(days / 30)} months`;
  return `in ${trim(days / 365)} years`;
}

function trim(n: number): string {
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

/** "Today", "Tomorrow", "In 5 days", "3 days ago", or a short date beyond a month. */
export function relativeDay(t: number, now: number): string {
  const a = new Date(t);
  a.setHours(0, 0, 0, 0);
  const b = new Date(now);
  b.setHours(0, 0, 0, 0);
  const diff = Math.round((a.getTime() - b.getTime()) / DAY);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff <= 30) return `In ${diff} days`;
  if (diff < -1 && diff >= -30) return `${-diff} days ago`;
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: a.getFullYear() === b.getFullYear() ? undefined : 'numeric' });
}

/** "2m 05s" style duration. */
export function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, '0')}s`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}

export function percent(x: number): string {
  return `${Math.round(x * 100)}%`;
}

export function plural(n: number, word: string, pluralWord = `${word}s`): string {
  return `${n} ${n === 1 ? word : pluralWord}`;
}
