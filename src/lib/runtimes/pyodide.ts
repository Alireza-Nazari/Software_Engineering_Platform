/**
 * Main-thread Pyodide loader, kept for code that needs synchronous access to the interpreter
 * on the page (PyViz's sys.settrace stepper, the review team's exercise runner).
 * Learner code should run in the worker runtime instead — it has timeouts, Stop, input() and
 * never freezes the page: `getPythonRuntime(runtimeBase).run({...})` from src/lib/runners/python.ts
 * (mode: 'test' + `tests` runs pytest-style tests against a solution). Owner: runners.
 */
export interface PyodideLike {
  setStdout(o: { batched: (s: string) => void }): void;
  setStderr(o: { batched: (s: string) => void }): void;
  runPythonAsync(code: string): Promise<unknown>;
  globals: { get(name: string): unknown; set(name: string, v: unknown): void };
}

let pyodide: Promise<PyodideLike> | null = null;

/** Loads Pyodide once per page from the self-hosted runtime folder (`runtimeBase` ends with "/"). */
export function loadPython(runtimeBase: string): Promise<PyodideLike> {
  pyodide ??= (async () => {
    const mod = (await import(/* @vite-ignore */ `${runtimeBase}pyodide/pyodide.mjs`)) as { loadPyodide: (o: { indexURL: string }) => Promise<PyodideLike> };
    return mod.loadPyodide({ indexURL: `${runtimeBase}pyodide/` });
  })();
  pyodide.catch(() => (pyodide = null));
  return pyodide;
}
