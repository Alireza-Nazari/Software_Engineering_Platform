/** pytest-style test result list (playground "Run tests"). Owner: runners. */
import { Check, MinusCircle, X } from 'lucide-react';
import type { TestResult } from '../../lib/runners/types';

export default function TestResults({ tests }: { tests: TestResult[] }) {
  if (!tests.length) {
    return <p className="rc-empty">No tests found. Define functions whose names start with test_ (for example def test_total():) and run tests again.</p>;
  }
  const failed = tests.filter((t) => !t.passed).length;
  const skipped = tests.filter((t) => t.skipped).length;
  return (
    <div>
      <p className={`pg-test-summary${failed ? ' pg-test-summary-fail' : ''}`} role="status">
        {failed ? `${failed} failed, ` : ''}
        {tests.length - failed - skipped} passed{skipped ? `, ${skipped} skipped` : ''}
      </p>
      <ul className="rc-tests">
        {tests.map((t) => (
          <li key={t.name} className="rc-test" data-passed={String(t.passed)} data-skipped={t.skipped ? 'true' : undefined}>
            <div className="rc-test-head">
              <span className="rc-test-icon">{t.skipped ? <MinusCircle size={14} aria-label="skipped" /> : t.passed ? <Check size={14} aria-label="passed" /> : <X size={14} aria-label="failed" />}</span>
              <code>{t.name}</code>
              {t.duration_ms !== undefined && <span className="rc-test-ms">{t.duration_ms < 1 ? '<1' : Math.round(t.duration_ms)} ms</span>}
            </div>
            {t.message && !t.passed && <pre className="rc-test-msg">{t.message}</pre>}
            {t.message && t.skipped && <p className="rc-test-out">{t.message}</p>}
            {t.output && <pre className="rc-test-out">{t.output}</pre>}
          </li>
        ))}
      </ul>
    </div>
  );
}
