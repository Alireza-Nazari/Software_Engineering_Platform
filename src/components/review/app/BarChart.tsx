/**
 * Small single-series bar chart (forecast, reviews per day). Tokens only: bars use the
 * accent, the "today" bar is emphasised, grid/axis recessive. Hover/focus shows a tooltip;
 * a visually hidden list carries the same data for screen readers. OWNER: review.
 */
import { useId, useState } from 'react';

export interface Bar {
  label: string;
  /** Short axis label (shown for a few bars only). */
  tick?: string;
  value: number;
  emphasis?: boolean;
}

export default function BarChart({ bars, title, unit, height = 96 }: { bars: Bar[]; title: string; unit: [string, string]; height?: number }) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...bars.map((b) => b.value));
  const total = bars.reduce((n, b) => n + b.value, 0);
  const fmt = (v: number) => `${v} ${v === 1 ? unit[0] : unit[1]}`;
  const h = hover !== null ? bars[hover] : null;
  return (
    <figure className="bar-chart" aria-labelledby={`${id}-t`}>
      <figcaption id={`${id}-t`} className="bar-chart-head">
        <span className="text-ui font-medium text-fg">{title}</span>
        <span className="code-chip" aria-live="polite">
          {h ? `${h.label}: ${fmt(h.value)}` : `${fmt(total)} total`}
        </span>
      </figcaption>
      <div className="bar-chart-plot" style={{ '--h': `${height}px` } as React.CSSProperties} aria-hidden="true" onMouseLeave={() => setHover(null)}>
        <span className="bar-chart-max code-chip">{max}</span>
        {bars.map((b, i) => (
          <span key={i} className="bar-chart-col" data-active={hover === i || undefined} onMouseEnter={() => setHover(i)}>
            <span className="bar-chart-bar" data-emphasis={b.emphasis || undefined} data-zero={b.value === 0 || undefined} style={{ '--v': `${(b.value / max) * 100}%` } as React.CSSProperties} />
          </span>
        ))}
      </div>
      <div className="bar-chart-ticks" aria-hidden="true">
        {bars.map((b, i) => (
          <span key={i}>{b.tick ?? ''}</span>
        ))}
      </div>
      <ul className="sr-only">
        {bars.map((b, i) => (
          <li key={i}>
            {b.label}: {fmt(b.value)}
          </li>
        ))}
      </ul>
    </figure>
  );
}
