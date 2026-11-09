/**
 * Shared main-thread Pyodide loader (foundation minimal version).
 * OWNER: runners — replace with the worker-based runtime client; keep `loadPython` working
 * (or re-export an equivalent) because PyViz's minimal version imports it.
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
