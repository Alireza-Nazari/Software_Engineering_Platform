/**
 * Renders a frames-and-objects Layout (src/lib/pyviz/layout.ts) as SVG. Used at build time by
 * <MemoryDiagram> (no JS shipped: Astro renders it to static HTML) and live by the visualizer.
 *
 * Colors are written as var(--token) presentation attributes (not classes) so the Figure
 * SVG/PNG download resolves them to the current theme (src/scripts/figures.ts), and both
 * themes work without extra CSS. Owner: pyviz.
 */
import type { Layout, LCell, Tone } from '../../lib/pyviz/layout';
import { FONT_SIZE } from '../../lib/pyviz/layout';

export interface MemorySvgProps {
  layout: Layout;
  /** Accessible name of the drawing (alt text). */
  title: string;
  titleId: string;
  className?: string;
  /** Long description id (e.g. the text-mode list next to a live diagram). */
  describedBy?: string;
}

const fillOf = (t: Tone, base: string) => (t === 'on' ? 'var(--accent-soft)' : base);
const strokeOf = (t: Tone, base: string) => (t === 'on' ? 'var(--accent)' : t === 'garbage' ? 'var(--fg-subtle)' : base);
const arrowOf = (t: Tone) => (t === 'on' ? 'var(--accent)' : 'var(--fg-muted)');

function Cell({ c, muted, mono = true, keyName = false }: { c: LCell; muted: boolean; mono?: boolean; keyName?: boolean }) {
  return (
    <g>
      <rect x={c.x} y={c.y} width={c.w} height={c.h} fill={fillOf(c.tone, keyName ? 'var(--surface-3)' : 'var(--surface-2)')} stroke={strokeOf(c.tone, 'var(--border)')} />
      {c.dot ? (
        <circle cx={c.dot.x} cy={c.dot.y} r="3.5" fill={arrowOf(c.tone)} />
      ) : (
        <text
          x={keyName ? c.x + 9 : c.x + c.w / 2}
          y={c.y + c.h / 2 + 4.5}
          textAnchor={keyName ? 'start' : 'middle'}
          fill={muted ? 'var(--fg-muted)' : keyName ? 'var(--fg-muted)' : 'var(--fg)'}
          fontFamily={mono ? undefined : 'var(--font-ui)'}
        >
          {c.text}
        </text>
      )}
      {c.index !== undefined && (
        <text x={c.x + c.w / 2} y={c.y - 4} textAnchor="middle" fontSize="10" fill="var(--fg-subtle)">
          {c.index}
        </text>
      )}
    </g>
  );
}

export default function MemorySvg({ layout: L, title, titleId, className, describedBy }: MemorySvgProps) {
  return (
    <svg
      className={className}
      viewBox={`-1 -1 ${L.W + 2} ${L.H + 2}`}
      width={L.W}
      height={L.H}
      role="img"
      aria-labelledby={titleId}
      {...(describedBy ? { 'aria-describedby': describedBy } : {})}
      style={{ ['--w' as string]: `${L.W}px` }}
      fontFamily="var(--font-code)"
      fontSize={FONT_SIZE}
    >
      <title id={titleId}>{title}</title>
      {L.frames.map((f, fi) => (
        <g key={`f${fi}`}>
          <rect x={f.x} y={f.y} width={f.w} height={f.h} rx="8" fill="var(--surface-2)" stroke={f.active ? 'var(--border-strong)' : 'var(--border)'} strokeWidth={f.active ? 1.5 : 1} />
          {/* "Global frame" is a caption; function frames keep their exact (case-sensitive) name. */}
          {f.label === 'Global frame' ? (
            <text x={f.x + 12} y={f.y + 18} fill={f.active ? 'var(--fg-muted)' : 'var(--fg-subtle)'} fontFamily="var(--font-ui)" fontSize="11.5" fontWeight="600" letterSpacing="0.04em">
              {f.label.toUpperCase()}
            </text>
          ) : (
            <text x={f.x + 12} y={f.y + 18} fill={f.active ? 'var(--fg)' : 'var(--fg-muted)'} fontSize="12" fontWeight="600">
              {f.label}
            </text>
          )}
          {f.names.map((n, ni) => {
            const pseudo = n.kind === 'return' || n.kind === 'yield';
            return (
              <g key={ni}>
                <rect
                  x={f.x + 6}
                  y={n.y + 3}
                  width={f.w - 12}
                  height={n.h - 6}
                  rx="5"
                  fill={fillOf(n.tone, pseudo ? 'var(--surface-2)' : 'var(--surface)')}
                  stroke={strokeOf(n.tone, 'var(--border)')}
                  strokeDasharray={n.kind === 'free' ? '4 3' : undefined}
                />
                <text x={f.x + 14} y={n.y + n.h / 2 + 4.5} fill={pseudo || n.kind === 'free' ? 'var(--fg-muted)' : 'var(--fg)'} fontWeight={pseudo ? undefined : 600} fontFamily={pseudo ? 'var(--font-ui)' : undefined} fontSize={pseudo ? 12 : undefined}>
                  {n.name}
                </text>
                {n.value !== undefined && (
                  <text x={f.x + f.w - 14} y={n.y + n.h / 2 + 4.5} textAnchor="end" fill="var(--fg)">
                    {n.value}
                  </text>
                )}
                {n.dot && <circle cx={n.dot.x} cy={n.dot.y} r="3.5" fill={arrowOf(n.tone)} />}
              </g>
            );
          })}
        </g>
      ))}
      {L.objects.map((o) => {
        const muted = o.tone === 'garbage';
        return (
          <g key={o.id} opacity={muted ? 0.78 : undefined}>
            <rect
              x={o.x}
              y={o.y}
              width={o.w}
              height={o.h}
              rx="8"
              fill={fillOf(o.tone, 'var(--surface)')}
              stroke={strokeOf(o.tone, 'var(--border-strong)')}
              strokeWidth={o.tone === 'on' ? 1.75 : 1.25}
              strokeDasharray={muted ? '5 4' : undefined}
            />
            <text x={o.x + 12} y={o.y + 17} fill={muted ? 'var(--fg-subtle)' : 'var(--fg-muted)'} fontFamily="var(--font-ui)" fontSize="11.5" fontWeight="600" letterSpacing="0.02em">
              {o.type}
              {o.note && (
                <tspan fill="var(--fg-subtle)" fontWeight="400">
                  {`  ${o.note}`}
                </tspan>
              )}
            </text>
            {o.value && (
              <text x={o.value.x} y={o.value.y + 4.5} fill={muted ? 'var(--fg-muted)' : 'var(--fg)'}>
                {o.value.text}
              </text>
            )}
            {o.cells.map((c, ci) => (
              <Cell key={`c${ci}`} c={c} muted={muted} />
            ))}
            {o.rows.map((rw, ri) => (
              <g key={`r${ri}`}>
                <Cell c={rw.key} muted={muted} keyName={rw.keyIsName} />
                <Cell c={rw.val} muted={muted} />
              </g>
            ))}
            {o.more && (
              <text x={o.more.x} y={o.more.y + 4} fill="var(--fg-subtle)" fontFamily="var(--font-ui)" fontSize="11.5">
                {o.more.text}
              </text>
            )}
          </g>
        );
      })}
      {L.arrows.map((a, ai) => (
        <g key={`a${ai}`}>
          <path d={a.d} fill="none" stroke={a.faded ? 'var(--fg-subtle)' : arrowOf(a.tone)} strokeWidth="1.6" strokeDasharray={a.faded ? '4 3' : undefined} />
          <path d={a.head} fill={a.faded ? 'var(--fg-subtle)' : arrowOf(a.tone)} />
        </g>
      ))}
      {L.legend.length > 0 && (
        <g transform={`translate(0 ${L.contentH + 18})`} fontFamily="var(--font-ui)" fontSize="12" fill="var(--fg-muted)">
          {L.legend.map((li) => (
            <g key={li.kind} transform={`translate(${li.x} 0)`}>
              {li.kind === 'arrow' && (
                <>
                  <path d="M0,8 H18" stroke="var(--fg-muted)" strokeWidth="1.6" />
                  <path d="M24,8 l-8,-4.5 v9 z" fill="var(--fg-muted)" />
                </>
              )}
              {li.kind === 'changed' && <rect x="2" y="1" width="20" height="14" rx="3" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.5" />}
              {li.kind === 'garbage' && <rect x="2" y="1" width="20" height="14" rx="3" fill="none" stroke="var(--fg-subtle)" strokeDasharray="4 3" />}
              {li.kind === 'free' && <rect x="2" y="1" width="20" height="14" rx="3" fill="var(--surface)" stroke="var(--border-strong)" strokeDasharray="3 2" />}
              <text x="30" y="12.5">
                {li.label}
              </text>
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
