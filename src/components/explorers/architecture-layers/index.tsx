/**
 * Architecture styles explorer: layered, Clean, hexagonal and CQRS drawn with the same request
 * ("place an order"). Step through the runtime flow, switch to source-code dependencies, and
 * check whether one module may import another. Owner: lab-sys.
 */
import { useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { Arrow, Explain, ExplorerFrame, Segmented, SelectField, StepControls, useStepper, type EdgeTone } from '../../../lib/lab-sys/ui';
import { STYLES, clipToRect, mayDepend, styleById, type ANode, type Style, type StyleId } from './model';
import './style.css';

export const meta: ExplorerMeta = {
  id: 'architecture-layers',
  title: 'Architecture styles',
  summary: 'Compare layered, Clean, hexagonal and CQRS architectures: follow one request through each, see which way the dependencies point, and test the dependency rule.',
  category: 'architecture',
  stage: 6,
  tags: ['architecture', 'layered', 'clean architecture', 'hexagonal', 'ports and adapters', 'cqrs', 'dependency inversion'],
  height: 760,
  owner: 'lab-sys',
};

interface Initial extends Record<string, unknown> {
  style: StyleId;
  view: 'flow' | 'deps';
}

export default function ArchitectureLayersExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const [styleId, setStyleId] = useState<StyleId>(STYLES.some((s) => s.id === initial.style) ? (initial.style as StyleId) : 'clean');
  const [view, setView] = useState<'flow' | 'deps'>(initial.view === 'deps' ? 'deps' : 'flow');
  const style = styleById(styleId);
  const stepper = useStepper(style.flow.length, { intervalMs: 2000 });
  const step = style.flow[stepper.index]!;
  const modules = style.nodes.filter((x) => x.kind !== 'store');
  const [a, setA] = useState(modules[0]!.id);
  const [b, setB] = useState(modules.at(-1)!.id);
  const aId = modules.some((m) => m.id === a) ? a : modules[0]!.id;
  const bId = modules.some((m) => m.id === b) ? b : modules.at(-1)!.id;
  const ok = mayDepend(style, aId, bId);
  const reverse = mayDepend(style, bId, aId);
  const labelOf = (id: string) => style.nodes.find((x) => x.id === id)?.label ?? id;

  return (
    <ExplorerFrame
      standalone={standalone}
      label="Architecture styles explorer"
      lead={
        <>
          An architecture decides <strong>where code lives</strong> and <strong>which way dependencies point</strong>. The same request, "place an order", is drawn in four styles. In <em>request flow</em> view, follow the numbered calls at runtime. In <em>dependencies</em> view, each arrow means "imports"; notice how Clean and hexagonal make the arrows point toward the business rules even when the calls go outward.
        </>
      }
      tryThis={[
        'In Layered, switch to dependencies: the business logic imports the data-access layer. In Clean, find the interface that reverses that arrow.',
        'In Hexagonal, list everything that can drive the application. Why is a test harness just another adapter?',
        'In CQRS, find the step where the read side can be stale.',
        'Use the checker: may an entity import a controller? May an adapter import a use case?',
      ]}
    >
      <div className="lsx-toolbar">
        <Segmented
          label="Style"
          value={styleId}
          onChange={(v) => {
            setStyleId(v);
            stepper.reset();
          }}
          options={STYLES.map((s) => ({ value: s.id, label: s.title.split(' ')[0]! }))}
        />
        <Segmented
          label="Show"
          value={view}
          onChange={setView}
          options={[
            { value: 'flow', label: 'Request flow' },
            { value: 'deps', label: 'Dependencies' },
          ]}
        />
      </div>
      <p className="lsx-note">
        <strong className="text-fg">{style.title}.</strong> {style.idea}
      </p>
      {view === 'flow' && <StepControls stepper={stepper} label="Call" />}
      <div className="lsx-split">
        <div className="lsx-stage lsx-stage-plain lsx-scroll" tabIndex={0} role="group" aria-label="Architecture diagram (scrollable)">
          <Diagram style={style} view={view} current={stepper.index} />
        </div>
        <div className="lsx-side">
          {view === 'flow' ? (
            <Explain title={`${stepper.index + 1} · ${labelOf(step.from)} → ${labelOf(step.to)}: ${step.label}`}>{step.explain}</Explain>
          ) : (
            <Explain title="Source-code dependencies">
              Each arrow means "this module imports that one". A change in the module an arrow points to can force a change in the module it starts from, so arrows should point toward what changes least: the business rules.
            </Explain>
          )}
          <div className="lsx-arch-check">
            <h4 className="lsx-h">Dependency rule checker</h4>
            <div className="lsx-fields">
              <SelectField label="May this module" value={aId} onChange={setA} options={modules.map((m) => ({ value: m.id, label: m.label }))} />
              <SelectField label="import this one?" value={bId} onChange={setB} options={modules.map((m) => ({ value: m.id, label: m.label }))} />
            </div>
            <Explain title={aId === bId ? 'Same module' : ok ? 'Yes, allowed' : 'No, this breaks the architecture'} tone={aId === bId ? 'default' : ok ? 'success' : 'danger'}>
              {aId === bId
                ? 'Pick two different modules.'
                : ok
                  ? `${labelOf(aId)} already depends on ${labelOf(bId)} (directly or through other modules), in the direction the style allows.`
                  : reverse
                    ? `${labelOf(bId)} depends on ${labelOf(aId)}. Importing back would create a cycle and point a dependency the wrong way.${styleId === 'clean' || styleId === 'hexagonal' ? ' If the inner code needs something from outside, define an interface (a port) inside and let the outer module implement it.' : ''}`
                    : `There is no dependency path from ${labelOf(aId)} to ${labelOf(bId)} in this design. Adding one couples parts the style keeps apart.`}
            </Explain>
          </div>
          <div className="lsx-arch-tradeoffs">
            <div>
              <h4 className="lsx-h">Strengths</h4>
              <ul>
                {style.tradeoffs.pro.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="lsx-h">Costs</h4>
              <ul>
                {style.tradeoffs.con.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </ExplorerFrame>
  );
}

function Diagram({ style, view, current }: { style: Style; view: 'flow' | 'deps'; current: number }) {
  const byId = new Map(style.nodes.map((x) => [x.id, x]));
  const edges =
    view === 'deps'
      ? style.deps.map(([f, t], i) => ({ key: `d${i}`, from: f, to: t, tone: 'default' as EdgeTone, dashed: false, label: '', num: 0 }))
      : style.flow.map((s, i) => ({ key: `f${i}`, from: s.from, to: s.to, tone: (i === current ? 'accent' : i < current ? 'default' : 'muted') as EdgeTone, dashed: Boolean(s.async), label: s.label, num: i + 1 }));
  const active = view === 'flow' ? new Set([style.flow[current]?.from, style.flow[current]?.to]) : new Set<string | undefined>();
  const desc =
    view === 'deps'
      ? `Dependencies: ${style.deps.map(([f, t]) => `${byId.get(f)?.label} imports ${byId.get(t)?.label}`).join('; ')}.`
      : `Request flow: ${style.flow.map((s, i) => `${i + 1}. ${byId.get(s.from)?.label} to ${byId.get(s.to)?.label}: ${s.label}`).join('; ')}.`;

  return (
    <svg className="lsx-svg lsx-minw lsx-arch" viewBox="0 0 600 350" style={{ ['--min-w' as string]: '520px' }} role="img" aria-label={`${style.title}. ${desc}`}>
      {style.regions.map((r) =>
        r.points ? (
          <g key={r.label}>
            <polygon points={r.points} className={`lsx-reg lsx-reg-${r.tone}`} />
            <text x={r.x + r.w / 2} y={r.y + 16} textAnchor="middle" className="t-subtle t-small t-strong">
              {r.label}
            </text>
          </g>
        ) : (
          <g key={r.label}>
            <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={12} className={`lsx-reg lsx-reg-${r.tone}`} />
            <text x={r.x + 10} y={r.y + 16} className="t-subtle t-small t-strong">
              {r.label}
            </text>
          </g>
        ),
      )}
      {edges.map((e) => {
        const f = byId.get(e.from)!;
        const t = byId.get(e.to)!;
        const p1 = clipToRect(f, t.x, t.y);
        const p2 = clipToRect(t, f.x, f.y);
        const mx = (p1.x + p2.x) / 2;
        const my = (p1.y + p2.y) / 2;
        return (
          <g key={e.key}>
            <Arrow x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} tone={e.tone} dashed={e.dashed} />
            {e.num > 0 && e.tone !== 'muted' && (
              <g>
                <circle cx={mx} cy={my} r={8} className={e.tone === 'accent' ? 'fill-accent' : 'lsx-num-bg'} />
                <text x={mx} y={my + 3.5} textAnchor="middle" className={`t-small t-strong ${e.tone === 'accent' ? 'lsx-num-on-accent' : ''}`}>
                  {e.num}
                </text>
              </g>
            )}
          </g>
        );
      })}
      {style.nodes.map((x) => (
        <NodeShape key={x.id} node={x} active={active.has(x.id)} />
      ))}
    </svg>
  );
}

function NodeShape({ node, active }: { node: ANode; active: boolean }) {
  const { x, y, w, h } = node;
  const left = x - w / 2;
  const top = y - h / 2;
  const cls = active ? 'box-accent' : node.kind === 'core' ? 'box lsx-core' : node.kind === 'port' ? 'box lsx-port' : 'box';
  const text = (
    <>
      <text x={x} y={node.sub ? y - 2 : y + 4} textAnchor="middle" className={`t-small t-strong${active ? ' t-accent' : ''}`}>
        {node.label}
      </text>
      {node.sub && (
        <text x={x} y={y + 11} textAnchor="middle" className="t-subtle t-small">
          {node.sub}
        </text>
      )}
    </>
  );
  if (node.kind === 'store') {
    const ry = 5;
    return (
      <g className="anim">
        <path d={`M${left},${top + ry} a${w / 2},${ry} 0 0 1 ${w},0 v${h - 2 * ry} a${w / 2},${ry} 0 0 1 ${-w},0 Z`} className={cls} />
        <path d={`M${left},${top + ry} a${w / 2},${ry} 0 0 0 ${w},0`} className="edge" />
        <g transform="translate(0 3)">{text}</g>
      </g>
    );
  }
  return (
    <g className="anim">
      <rect x={left} y={top} width={w} height={h} rx={node.kind === 'port' ? 4 : 8} className={`${cls}${node.kind === 'external' ? ' box-dashed' : ''}`} />
      {text}
    </g>
  );
}
