/**
 * Exercises island (SPEC 4.2 §13). OWNER: review — keeps ExercisesIslandProps.
 *
 *  - Bloom-graded cards: conceptual, code reading, debugging, coding, design.
 *  - Coding/debugging (Python): editor with Tab indentation, Ctrl/Cmd+Enter runs the
 *    pytest-style `test_*` functions in Pyodide, per-test results with messages and stdout.
 *  - Open questions: write an answer, submit, compare with the model answer and rubric, then
 *    self-assess (only "I got it" counts as passed).
 *  - Hints are revealed one at a time; the solution / model answer unlocks only after an
 *    attempt (this session or a stored one). Drafts persist per device (localStorage).
 *  - Evidence: every submission is an ExerciseAttemptRecord (+ `exercise` evidence).
 */
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Check, CircleAlert, Eye, Lightbulb, Loader2, Lock, Play, RotateCcw, Send, Terminal, X } from 'lucide-react';
import type { ExercisesIslandProps, RenderedExercise } from '../../contracts/islands';
import { canReveal, exerciseStatus, hintLabel, isAutoGraded, selfGradePassed, SELF_GRADE_LABELS, type ExerciseStatus, type SelfGrade } from '../../lib/assessment/exercise';
import { loadPython } from '../../lib/runtimes/pyodide';
import { Html, loadDb, readLocal, writeLocal } from './shared';

const KIND_LABEL: Record<RenderedExercise['kind'], string> = {
  conceptual: 'Conceptual',
  'code-reading': 'Code reading',
  debugging: 'Debugging',
  coding: 'Coding',
  design: 'Design',
};

const RUNNER = `
import json, io, contextlib
def __sea_run_tests(code, tests):
    ns = {"__name__": "__exercise__"}
    out = io.StringIO()
    results = []
    try:
        with contextlib.redirect_stdout(out):
            exec(compile(code, "solution.py", "exec"), ns)
    except BaseException as e:
        return json.dumps({"results": [{"name": "your code runs", "passed": False, "message": f"{type(e).__name__}: {e}"}], "stdout": out.getvalue()[-4000:]})
    try:
        exec(compile(tests, "test_solution.py", "exec"), ns)
    except BaseException as e:
        return json.dumps({"results": [{"name": "tests load", "passed": False, "message": f"{type(e).__name__}: {e}"}], "stdout": out.getvalue()[-4000:]})
    for name, fn in list(ns.items()):
        if name.startswith("test_") and callable(fn):
            try:
                with contextlib.redirect_stdout(out):
                    fn()
                results.append({"name": name, "passed": True})
            except AssertionError as e:
                results.append({"name": name, "passed": False, "message": f"AssertionError: {e}" if str(e) else "AssertionError"})
            except BaseException as e:
                results.append({"name": name, "passed": False, "message": f"{type(e).__name__}: {e}"})
    return json.dumps({"results": results, "stdout": out.getvalue()[-4000:]})
`;

interface TestResult {
  name: string;
  passed: boolean;
  message?: string;
}

type RunState = 'idle' | 'loading' | 'running';

const draftKey = (lessonId: string, id: string) => `sea:exercise:${lessonId}:${id}`;

function ExerciseCard({ ex, index, lessonId, runtimeBase, stored, onSaved }: { ex: RenderedExercise; index: number; lessonId: string; runtimeBase: string; stored: ExerciseStatus | undefined; onSaved: () => void }) {
  const auto = isAutoGraded(ex);
  const editor = (ex.kind === 'coding' || ex.kind === 'debugging') && !!ex.tests;
  const [text, setText] = useState(() => readLocal(draftKey(lessonId, ex.id)) ?? (editor ? (ex.starter ?? '') : ''));
  const [hints, setHints] = useState(0);
  const [attemptedNow, setAttemptedNow] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [run, setRun] = useState<RunState>('idle');
  const [results, setResults] = useState<TestResult[] | null>(null);
  const [stdout, setStdout] = useState('');
  const [runError, setRunError] = useState<string | null>(null);
  const [selfGrade, setSelfGrade] = useState<SelfGrade | null>(null);
  const [saveError, setSaveError] = useState(false);
  const solutionRef = useRef<HTMLDivElement>(null);
  const fieldId = `ex-${lessonId}-${ex.id}`.replace(/[^a-zA-Z0-9_-]/g, '-');

  useEffect(() => {
    const t = setTimeout(() => writeLocal(draftKey(lessonId, ex.id), text && text !== (editor ? ex.starter ?? '' : '') ? text : null), 300);
    return () => clearTimeout(t);
  }, [text, lessonId, ex.id, ex.starter, editor]);

  const unlocked = canReveal({ attemptedNow, storedAttempts: stored?.attempts ?? 0 });
  const hasSolution = !!(ex.solutionHtml || ex.answerHtml);
  const passedAll = !!results && results.length > 0 && results.every((r) => r.passed);

  async function save(passed: boolean, tests?: TestResult[]) {
    try {
      const { saveExerciseAttempt } = await loadDb();
      await saveExerciseAttempt({
        lessonId,
        exerciseId: ex.id,
        code: editor ? text : undefined,
        answer: editor ? undefined : text,
        passed,
        tests,
        hintsUsed: hints,
        revealedSolution: reveal,
        at: Date.now(),
      });
      setSaveError(false);
      onSaved();
    } catch {
      setSaveError(true);
    }
  }

  async function runTests() {
    if (run !== 'idle') return;
    setRunError(null);
    setRun('loading');
    try {
      const py = await loadPython(runtimeBase);
      setRun('running');
      await py.runPythonAsync(RUNNER);
      py.globals.set('__sea_code', text);
      py.globals.set('__sea_tests', ex.tests ?? '');
      const raw = (await py.runPythonAsync('__sea_run_tests(__sea_code, __sea_tests)')) as string;
      const parsed = JSON.parse(raw) as { results: TestResult[]; stdout: string };
      setResults(parsed.results);
      setStdout(parsed.stdout);
      setAttemptedNow(true);
      void save(parsed.results.length > 0 && parsed.results.every((r) => r.passed), parsed.results);
    } catch (e) {
      setRunError((e as Error).message || 'The Python runtime could not start.');
    } finally {
      setRun('idle');
    }
  }

  function submitOpen() {
    if (!text.trim()) return;
    setAttemptedNow(true);
    setReveal(true);
    void save(false);
    requestAnimationFrame(() => solutionRef.current?.focus());
  }

  function grade(g: SelfGrade) {
    setSelfGrade(g);
    if (selfGradePassed(g)) void save(true);
  }

  function onEditorKey(e: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (auto) void runTests();
      else submitOpen();
      return;
    }
    if (e.key === 'Tab' && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey && editor) {
      // Indent with 4 spaces. Press Escape first to move focus with Tab instead.
      if ((e.currentTarget.dataset.escaped ?? '') === '1') return;
      e.preventDefault();
      const el = e.currentTarget;
      const { selectionStart: s, selectionEnd: end } = el;
      const next = `${text.slice(0, s)}    ${text.slice(end)}`;
      setText(next);
      requestAnimationFrame(() => el.setSelectionRange(s + 4, s + 4));
    }
    if (e.key === 'Escape') e.currentTarget.dataset.escaped = '1';
    else if (e.key !== 'Tab' && e.key !== 'Shift') e.currentTarget.dataset.escaped = '';
  }

  const status: 'passed' | 'attempted' | 'new' = stored?.passed || passedAll || (selfGrade && selfGradePassed(selfGrade)) ? 'passed' : stored?.attempted || attemptedNow ? 'attempted' : 'new';

  return (
    <li className="exercise" data-status={status} id={`exercise-${ex.id}`}>
      <header className="exercise-head">
        <span className="exercise-num" aria-hidden>
          {status === 'passed' ? <Check size={13} /> : index + 1}
        </span>
        <h3 className="exercise-title">{ex.title}</h3>
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="badge">{KIND_LABEL[ex.kind]}</span>
          <span className="badge badge-outline" title="Bloom's level">
            {ex.bloom}
          </span>
          {ex.difficulty && <span className="badge badge-outline">{ex.difficulty}</span>}
          {status === 'passed' && <span className="badge badge-success">Passed</span>}
          {status === 'attempted' && <span className="badge badge-warning">Attempted</span>}
        </span>
      </header>
      <Html html={ex.promptHtml} className="exercise-prompt" />
      {!editor && ex.starterHtml && <Html html={ex.starterHtml} className="exercise-code" />}

      {editor ? (
        <div className="exercise-editor">
          <div className="exercise-editor-bar">
            <label className="label m-0" htmlFor={fieldId}>
              {ex.kind === 'debugging' ? 'Fix the code' : 'Your solution'}
            </label>
            <span className="hint">
              {ex.lang} · <kbd className="kbd">Tab</kbd> indents · <kbd className="kbd">Esc</kbd> <kbd className="kbd">Tab</kbd> leaves
            </span>
          </div>
          <textarea
            id={fieldId}
            className="textarea exercise-textarea"
            rows={Math.min(22, Math.max(6, text.split('\n').length + 1))}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onEditorKey}
            aria-describedby={`${fieldId}-help`}
          />
          <p id={`${fieldId}-help`} className="sr-only">
            Tab inserts four spaces. Press Escape, then Tab, to move focus out of the editor. Control or Command plus Enter {auto ? 'runs the tests' : 'submits'}.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {auto ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={runTests} disabled={run !== 'idle'}>
                {run !== 'idle' ? <Loader2 size={13} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Play size={13} aria-hidden />}
                {run === 'loading' ? 'Starting Python…' : run === 'running' ? 'Running tests…' : 'Run tests'}
              </button>
            ) : (
              <button type="button" className="btn btn-secondary btn-sm" onClick={submitOpen} disabled={!text.trim()}>
                <Send size={13} aria-hidden /> Submit attempt
              </button>
            )}
            {ex.starter !== undefined && text !== ex.starter && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setText(ex.starter ?? '')}>
                <RotateCcw size={13} aria-hidden /> Reset code
              </button>
            )}
            <span className="hint hidden sm:inline">
              <kbd className="kbd">Ctrl</kbd> <kbd className="kbd">Enter</kbd>
            </span>
            {results && (
              <span className={`badge ${passedAll ? 'badge-success' : 'badge-danger'} ml-auto`} role="status">
                {results.filter((r) => r.passed).length} / {results.length} tests passed
              </span>
            )}
          </div>
          {run === 'loading' && <p className="hint">The Python runtime loads once per page (a few seconds the first time, offline after that).</p>}
          {runError && (
            <p className="exercise-error" role="alert">
              <CircleAlert size={14} aria-hidden /> {runError}
            </p>
          )}
          {results && (
            <ul className="exercise-results" aria-label="Test results">
              {results.map((r) => (
                <li key={r.name} data-passed={r.passed}>
                  {r.passed ? <Check size={14} aria-hidden /> : <X size={14} aria-hidden />}
                  <code>{r.name}</code>
                  <span className="sr-only">{r.passed ? 'passed' : 'failed'}</span>
                  {r.message && <span className="exercise-result-msg">{r.message}</span>}
                </li>
              ))}
            </ul>
          )}
          {stdout && (
            <details className="exercise-stdout">
              <summary>
                <Terminal size={13} aria-hidden /> Output printed by your code
              </summary>
              <pre>{stdout}</pre>
            </details>
          )}
          {passedAll && <p className="exercise-pass">All tests pass. Compare with the reference solution below: a different approach can still be correct.</p>}
        </div>
      ) : (
        <div className="exercise-editor">
          <label className="label" htmlFor={fieldId}>
            Your answer
          </label>
          <textarea
            id={fieldId}
            className="textarea"
            rows={ex.kind === 'design' ? 7 : 4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onEditorKey}
            readOnly={attemptedNow}
            placeholder={ex.kind === 'design' ? 'Sketch your design: the parts, how data flows, and the trade-offs you accept.' : 'Write your answer in your own words before you look at the model answer.'}
          />
          {!attemptedNow && (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-secondary btn-sm" disabled={!text.trim()} onClick={submitOpen}>
                <Send size={13} aria-hidden /> Submit and compare
              </button>
              <span className="hint">The model answer unlocks after you submit.</span>
            </div>
          )}
        </div>
      )}

      {ex.hintsHtml.length > 0 && (
        <div className="exercise-hints">
          {ex.hintsHtml.slice(0, hints).map((h, i) => (
            <div key={i} className="exercise-hint">
              <span className="eyebrow">
                Hint {i + 1} of {ex.hintsHtml.length}
              </span>
              <Html html={h} />
            </div>
          ))}
          {hints < ex.hintsHtml.length && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setHints(hints + 1)}>
              <Lightbulb size={13} aria-hidden /> {hintLabel(hints, ex.hintsHtml.length)}
            </button>
          )}
        </div>
      )}

      {hasSolution && (
        <div className="exercise-solution" ref={solutionRef} tabIndex={-1}>
          {reveal ? (
            <>
              <span className="eyebrow">{ex.answerHtml ? 'Model answer' : 'Reference solution'}</span>
              {ex.answerHtml && <Html html={ex.answerHtml} className="exercise-answer" />}
              {ex.solutionHtml && <Html html={ex.solutionHtml} />}
              {ex.explanationHtml && <Html html={ex.explanationHtml} className="exercise-answer" />}
              {ex.rubric.length > 0 && (
                <div className="exercise-rubric-box">
                  <span className="eyebrow">Check your answer against the rubric</span>
                  <ul className="exercise-rubric">
                    {ex.rubric.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
              {!auto && attemptedNow && (
                <div className="exercise-selfgrade" role="group" aria-label="How did your answer compare?">
                  <span className="text-ui font-medium text-fg">How did your answer compare?</span>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(SELF_GRADE_LABELS) as SelfGrade[]).map((g) => (
                      <button key={g} type="button" className="btn btn-secondary btn-sm" aria-pressed={selfGrade === g} data-grade={g} onClick={() => grade(g)} disabled={!!selfGrade}>
                        {SELF_GRADE_LABELS[g]}
                      </button>
                    ))}
                  </div>
                  {selfGrade && (
                    <p className="hint" role="status">
                      {selfGradePassed(selfGrade) ? 'Recorded as passed.' : 'Recorded. Re-read the model answer, then try this exercise again tomorrow.'}
                    </p>
                  )}
                </div>
              )}
            </>
          ) : unlocked ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReveal(true)}>
              <Eye size={13} aria-hidden /> {ex.answerHtml ? 'Show the model answer' : 'Show the reference solution'}
            </button>
          ) : (
            <p className="exercise-locked">
              <Lock size={13} aria-hidden /> {auto ? 'The solution unlocks after you run the tests once.' : 'The model answer unlocks after you submit an attempt.'}
            </p>
          )}
        </div>
      )}
      {saveError && (
        <p className="exercise-error" role="alert">
          <CircleAlert size={14} aria-hidden /> This attempt could not be saved on this device, so it will not count toward mastery.
        </p>
      )}
    </li>
  );
}

export default function Exercises({ lessonId, exercises, runtimeBase }: ExercisesIslandProps) {
  const [stored, setStored] = useState<Map<string, ExerciseStatus>>(new Map());
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { getDB } = await loadDb();
        const rows = await getDB().exerciseAttempts.where('lessonId').equals(lessonId).toArray();
        if (!alive) return;
        const by = new Map<string, typeof rows>();
        for (const r of rows) by.set(r.exerciseId, [...(by.get(r.exerciseId) ?? []), r]);
        setStored(new Map([...by].map(([id, list]) => [id, exerciseStatus(list)])));
      } catch {
        /* storage unavailable */
      }
    })();
    return () => {
      alive = false;
    };
  }, [lessonId, tick]);

  if (!exercises.length) {
    return (
      <div className="quiz not-prose quiz-empty">
        <p className="font-medium text-fg">No exercises for this lesson yet.</p>
        <p className="hint">Exercises live in exercises.yaml beside the lesson.</p>
      </div>
    );
  }
  const passed = exercises.filter((e) => stored.get(e.id)?.passed).length;
  return (
    <div className="not-prose exercises-wrap">
      <p className="exercises-summary hint" aria-live="polite">
        {passed > 0 ? `${passed} of ${exercises.length} passed on this device. ` : ''}Hints open one at a time; solutions unlock after your attempt.
      </p>
      <ol className="exercises">
        {exercises.map((ex, i) => (
          <ExerciseCard key={ex.id} ex={ex} index={i} lessonId={lessonId} runtimeBase={runtimeBase} stored={stored.get(ex.id)} onSaved={() => setTick((t) => t + 1)} />
        ))}
      </ol>
    </div>
  );
}
