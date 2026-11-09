/**
 * Exercises island (SPEC 4.2 §13): Bloom-graded exercises, progressive hints, answers hidden
 * until the learner attempts, automatic pytest-style tests for Python coding/debugging.
 * OWNER: review — replace in place; keep ExercisesIslandProps.
 * Foundation minimal version: textarea editor, Python tests in main-thread Pyodide.
 */
import { useState } from 'react';
import { Check, Eye, Lightbulb, Loader2, Play, X } from 'lucide-react';
import type { ExercisesIslandProps, RenderedExercise } from '../../contracts/islands';
import { loadPython } from '../../lib/runtimes/pyodide';

const Html = ({ html, className }: { html: string; className?: string }) => <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;

const KIND_LABEL: Record<RenderedExercise['kind'], string> = {
  conceptual: 'Conceptual',
  'code-reading': 'Code reading',
  debugging: 'Debugging',
  coding: 'Coding',
  design: 'Design',
};

const RUNNER = `
import json, traceback
def __sea_run_tests(code, tests):
    ns = {"__name__": "__exercise__"}
    results = []
    try:
        exec(compile(code, "solution.py", "exec"), ns)
    except Exception as e:
        return json.dumps([{"name": "your code runs", "passed": False, "message": f"{type(e).__name__}: {e}"}])
    exec(compile(tests, "test_solution.py", "exec"), ns)
    for name, fn in list(ns.items()):
        if name.startswith("test_") and callable(fn):
            try:
                fn()
                results.append({"name": name, "passed": True})
            except AssertionError as e:
                results.append({"name": name, "passed": False, "message": f"AssertionError: {e}" if str(e) else "AssertionError"})
            except Exception as e:
                results.append({"name": name, "passed": False, "message": f"{type(e).__name__}: {e}"})
    return json.dumps(results)
`;

interface TestResult {
  name: string;
  passed: boolean;
  message?: string;
}

function ExerciseCard({ ex, index, lessonId, runtimeBase }: { ex: RenderedExercise; index: number; lessonId: string; runtimeBase: string }) {
  const [hints, setHints] = useState(0);
  const [text, setText] = useState(ex.starter ?? '');
  const [attempted, setAttempted] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<TestResult[] | null>(null);
  const coding = (ex.kind === 'coding' || ex.kind === 'debugging') && ex.tests;
  const canRun = coding && ex.lang === 'python';

  async function save(passed: boolean, tests?: TestResult[]) {
    try {
      const { saveExerciseAttempt } = await import('../../lib/db');
      await saveExerciseAttempt({ lessonId, exerciseId: ex.id, code: coding ? text : undefined, answer: coding ? undefined : text, passed, tests, hintsUsed: hints, revealedSolution: reveal, at: Date.now() });
    } catch {
      /* storage unavailable */
    }
  }

  async function runTests() {
    setRunning(true);
    try {
      const py = await loadPython(runtimeBase);
      await py.runPythonAsync(RUNNER);
      py.globals.set('__sea_code', text);
      py.globals.set('__sea_tests', ex.tests ?? '');
      const res = JSON.parse((await py.runPythonAsync('__sea_run_tests(__sea_code, __sea_tests)')) as string) as TestResult[];
      setResults(res);
      setAttempted(true);
      void save(res.length > 0 && res.every((r) => r.passed), res);
    } catch (e) {
      setResults([{ name: 'runtime', passed: false, message: (e as Error).message }]);
    } finally {
      setRunning(false);
    }
  }

  const passedAll = results && results.length > 0 && results.every((r) => r.passed);
  return (
    <li className="exercise">
      <header className="exercise-head">
        <span className="exercise-num" aria-hidden>
          {index + 1}
        </span>
        <h3 className="exercise-title">{ex.title}</h3>
        <span className="flex flex-wrap gap-1.5">
          <span className="badge">{KIND_LABEL[ex.kind]}</span>
          <span className="badge badge-outline">{ex.bloom}</span>
        </span>
      </header>
      <Html html={ex.promptHtml} className="exercise-prompt" />

      {coding ? (
        <div className="exercise-editor">
          <label className="label" htmlFor={`ex-${lessonId}-${ex.id}`}>
            {ex.kind === 'debugging' ? 'Fix the code' : 'Your solution'} <span className="hint">({ex.lang})</span>
          </label>
          <textarea id={`ex-${lessonId}-${ex.id}`} className="textarea font-mono text-sm" rows={Math.min(18, Math.max(6, text.split('\n').length + 1))} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="flex flex-wrap items-center gap-2">
            {canRun ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={runTests} disabled={running}>
                {running ? <Loader2 size={13} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Play size={13} aria-hidden />}
                {running ? 'Running tests…' : 'Run tests'}
              </button>
            ) : (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => (setAttempted(true), void save(false))}>
                I have tried it
              </button>
            )}
            {results && (
              <span className={`badge ${passedAll ? 'badge-success' : 'badge-danger'}`} role="status">
                {results.filter((r) => r.passed).length} / {results.length} tests passed
              </span>
            )}
          </div>
          {results && (
            <ul className="exercise-results">
              {results.map((r) => (
                <li key={r.name} data-passed={r.passed}>
                  {r.passed ? <Check size={14} aria-hidden /> : <X size={14} aria-hidden />}
                  <code>{r.name}</code>
                  {r.message && <span className="hint">{r.message}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="exercise-editor">
          <label className="label" htmlFor={`ex-${lessonId}-${ex.id}`}>
            Your answer
          </label>
          <textarea id={`ex-${lessonId}-${ex.id}`} className="textarea" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write your answer before revealing the model answer." />
          <div>
            <button type="button" className="btn btn-secondary btn-sm" disabled={!text.trim()} onClick={() => (setAttempted(true), setReveal(true), void save(true))}>
              <Eye size={13} aria-hidden /> Compare with the model answer
            </button>
          </div>
        </div>
      )}

      {ex.hintsHtml.length > 0 && (
        <div className="exercise-hints">
          {ex.hintsHtml.slice(0, hints).map((h, i) => (
            <div key={i} className="exercise-hint">
              <span className="eyebrow">Hint {i + 1}</span>
              <Html html={h} />
            </div>
          ))}
          {hints < ex.hintsHtml.length && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setHints(hints + 1)}>
              <Lightbulb size={13} aria-hidden /> Show hint {hints + 1} of {ex.hintsHtml.length}
            </button>
          )}
        </div>
      )}

      {(ex.solutionHtml || ex.answerHtml) && (
        <div className="exercise-solution">
          {reveal ? (
            <>
              <span className="eyebrow">{ex.answerHtml ? 'Model answer' : 'Reference solution'}</span>
              {ex.answerHtml && <Html html={ex.answerHtml} />}
              {ex.solutionHtml && <Html html={ex.solutionHtml} />}
              {ex.explanationHtml && <Html html={ex.explanationHtml} className="mt-3" />}
              {ex.rubric.length > 0 && (
                <ul className="exercise-rubric">
                  {ex.rubric.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm" disabled={!attempted} onClick={() => setReveal(true)} title={attempted ? undefined : 'Attempt the exercise first'}>
              <Eye size={13} aria-hidden /> {attempted ? 'Reveal solution' : 'Solution unlocks after your attempt'}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

export default function Exercises({ lessonId, exercises, runtimeBase }: ExercisesIslandProps) {
  if (!exercises.length) {
    return (
      <div className="quiz not-prose quiz-empty">
        <p className="font-medium text-fg">No exercises for this lesson yet.</p>
        <p className="hint">Exercises live in exercises.yaml beside the lesson.</p>
      </div>
    );
  }
  return (
    <ol className="exercises not-prose">
      {exercises.map((ex, i) => (
        <ExerciseCard key={ex.id} ex={ex} index={i} lessonId={lessonId} runtimeBase={runtimeBase} />
      ))}
    </ol>
  );
}
