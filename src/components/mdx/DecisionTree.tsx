/**
 * Decision tree island: answer one question at a time, see the path taken, reach a
 * recommendation with its reason. Keyboard operable; "Show whole tree" lists every branch.
 * Contract: DecisionTreeProps (src/contracts/mdx.ts). Owner: foundation.
 */
import { useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import type { DecisionLeaf, DecisionNode, DecisionQuestion, DecisionTreeProps } from '../../contracts/mdx';

const isLeaf = (n: DecisionNode): n is DecisionLeaf => 'answer' in n;

function Outline({ node }: { node: DecisionNode }) {
  if (isLeaf(node)) {
    return (
      <span className="dtree-leaf">
        <strong>{node.answer}</strong>
        {node.why && <span className="hint"> — {node.why}</span>}
      </span>
    );
  }
  return (
    <>
      <span className="dtree-q">{node.question}</span>
      <ul>
        {node.options.map((o) => (
          <li key={o.label}>
            <span className="badge badge-outline">{o.label}</span> <Outline node={o.next} />
          </li>
        ))}
      </ul>
    </>
  );
}

export default function DecisionTree({ title, root, lessonHrefs = {} }: DecisionTreeProps & { lessonHrefs?: Record<string, string> }) {
  const [path, setPath] = useState<{ q: DecisionQuestion; label: string }[]>([]);
  const [all, setAll] = useState(false);
  let node: DecisionNode = root;
  for (const p of path) node = (node as DecisionQuestion).options.find((o) => o.label === p.label)!.next;

  return (
    <section className="dtree not-prose" aria-label={title ?? 'Decision tree'}>
      <header className="dtree-head">
        <span className="font-semibold text-fg">{title ?? 'Decision tree'}</span>
        <span className="flex gap-1">
          {path.length > 0 && !all && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPath([])}>
              <RotateCcw size={13} aria-hidden /> Start over
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" aria-pressed={all} onClick={() => setAll(!all)}>
            {all ? 'Step through' : 'Show whole tree'}
          </button>
        </span>
      </header>
      {all ? (
        <div className="dtree-outline">
          <Outline node={root} />
        </div>
      ) : (
        <div className="dtree-body">
          {path.length > 0 && (
            <ol className="dtree-path" aria-label="Your answers">
              {path.map((p, i) => (
                <li key={i}>
                  <span className="hint">{p.q.question}</span>
                  <span className="badge">{p.label}</span>
                </li>
              ))}
            </ol>
          )}
          {isLeaf(node) ? (
            <div className="dtree-result" role="status">
              <span className="eyebrow">Recommendation</span>
              <p className="text-lg font-semibold text-fg">{node.answer}</p>
              {node.why && <p className="text-ui text-fg-muted">{node.why}</p>}
              {node.lesson && lessonHrefs[node.lesson] && (
                <a className="link text-ui" href={lessonHrefs[node.lesson]}>
                  Read the lesson <ArrowRight size={13} aria-hidden className="inline" />
                </a>
              )}
            </div>
          ) : (
            <fieldset className="dtree-question">
              <legend className="text-md font-medium text-fg">{node.question}</legend>
              <div className="flex flex-wrap gap-2">
                {node.options.map((o) => (
                  <button key={o.label} type="button" className="btn btn-secondary" onClick={() => setPath([...path, { q: node as DecisionQuestion, label: o.label }])}>
                    {o.label}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        </div>
      )}
    </section>
  );
}
