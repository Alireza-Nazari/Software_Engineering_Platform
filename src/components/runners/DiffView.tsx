/** Expected-vs-actual line diff for a runnable cell. Owner: runners. */
import { diffOutput } from '../../lib/runners/compare';

export default function DiffView({ expected, actual }: { expected: string; actual: string }) {
  const lines = diffOutput(expected, actual);
  return (
    <div className="rc-diff" role="table" aria-label="Differences between expected and actual output">
      <div className="rc-diff-legend" aria-hidden="true">
        <span data-kind="missing">− expected, not printed</span>
        <span data-kind="extra">+ printed, not expected</span>
      </div>
      <pre className="rc-diff-body">
        {lines.map((l, i) => (
          <div key={i} className="rc-diff-line" data-kind={l.kind} role="row">
            <span className="rc-diff-sign" role="cell">
              <span aria-hidden="true">{l.kind === 'missing' ? '−' : l.kind === 'extra' ? '+' : ' '}</span>
              <span className="sr-only">{l.kind === 'missing' ? 'Expected but not printed:' : l.kind === 'extra' ? 'Printed but not expected:' : 'Same:'}</span>
            </span>
            <span role="cell">{l.text || ' '}</span>
          </div>
        ))}
      </pre>
    </div>
  );
}
