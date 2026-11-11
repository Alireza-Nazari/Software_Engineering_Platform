/**
 * Accessible text mode of the visualizer: the same frames and objects as the diagram, as
 * structured lists. Changes are spelled out in words (never color only). Owner: pyviz.
 */
import type { DiagramItem, DiagramModel, DiagramObject, MemoryState } from '../../lib/pyviz/types';
import { objectLabel } from '../../lib/pyviz/memory';

const STATE_WORDS: Partial<Record<MemoryState, string>> = { new: 'new', changed: 'changed', garbage: 'no references left' };

function Flag({ state }: { state?: MemoryState }) {
  const w = state && STATE_WORDS[state];
  return w ? <span className={`pv-flag pv-flag-${state}`}>{w}</span> : null;
}

function Item({ it, byId }: { it: DiagramItem; byId: Map<string, DiagramObject> }) {
  if (typeof it === 'string') return <code>{it}</code>;
  return (
    <>
      {it.ref ? <span className="pv-ref">→ {objectLabel(byId.get(it.ref), it.ref)}</span> : <code>{it.label}</code>}
      <Flag state={it.state} />
    </>
  );
}

export default function TextView({ model }: { model: DiagramModel }) {
  const byId = new Map(model.objects.map((o) => [o.id, o]));
  return (
    <div className="pv-text">
      <h4 className="pv-text-h">Frames (call stack, outermost first)</h4>
      <ol className="pv-text-list">
        {model.frames.map((f, fi) => (
          <li key={fi}>
            <span className="pv-text-frame">
              {f.label ?? 'Global frame'}
              {f.active && model.frames.length > 1 && <span className="pv-flag">running</span>}
            </span>
            {f.names.length ? (
              <ul>
                {f.names.map((n) => (
                  <li key={n.name}>
                    <code className="pv-text-name">{n.name}</code>
                    {n.kind === 'free' && <span className="pv-text-note"> (from the enclosing function)</span>}{' '}
                    {n.ref ? <span className="pv-ref">→ {objectLabel(byId.get(n.ref), n.ref)}</span> : <code>{n.value}</code>}
                    <Flag state={n.state} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="pv-text-note">No names yet.</p>
            )}
          </li>
        ))}
      </ol>
      <h4 className="pv-text-h">Objects</h4>
      {model.objects.length ? (
        <ul className="pv-text-list">
          {model.objects.map((o) => (
            <li key={o.id}>
              <span className="pv-text-frame">
                {objectLabel(o, o.id)}
                {o.note && !o.note.startsWith('#') ? <span className="pv-text-note"> {o.note}</span> : o.note?.includes('·') ? <span className="pv-text-note"> {o.note.split('·').slice(1).join('·')}</span> : null}
                <Flag state={o.state} />
              </span>
              {o.value !== undefined && (
                <p>
                  <code>{o.value}</code>
                </p>
              )}
              {o.items && (
                <ol className="pv-text-items" start={0}>
                  {o.items.length ? (
                    o.items.map((it, k) => (
                      <li key={k}>
                        {o.indexed && <span className="pv-text-note">[{k}] </span>}
                        <Item it={it} byId={byId} />
                      </li>
                    ))
                  ) : (
                    <li className="pv-text-note">empty</li>
                  )}
                </ol>
              )}
              {o.rows && (
                <ul>
                  {o.rows.length ? (
                    o.rows.map((r, k) => (
                      <li key={k}>
                        <Item it={r.key} byId={byId} />: <Item it={r.val} byId={byId} />
                      </li>
                    ))
                  ) : (
                    <li className="pv-text-note">empty</li>
                  )}
                </ul>
              )}
              {o.more ? <p className="pv-text-note">and {o.more} more</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="pv-text-note">No objects yet.</p>
      )}
    </div>
  );
}
