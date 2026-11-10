/**
 * Shared types of the in-browser runners (Python / SQL / TypeScript). Browser-safe, no imports.
 * Owner: runners.
 */

export type RunLang = 'python' | 'sql' | 'ts';

/** One piece of console output, in the order the program produced it. */
export interface OutputChunk {
  /** `stdin` = a line the program read (echoed for the learner; never compared). */
  stream: 'stdout' | 'stderr' | 'stdin' | 'system';
  text: string;
}

export interface PythonErrorInfo {
  type: string;
  message: string;
  /** File and line of the innermost learner frame (null for runtime-level errors). */
  file: string | null;
  line: number | null;
  /** Traceback restricted to learner frames, exactly as printed to stderr. */
  traceback: string;
}

export interface TestResult {
  name: string;
  passed: boolean;
  skipped?: boolean;
  message?: string;
  output?: string;
  duration_ms?: number;
}

export interface SqlResultSet {
  columns: string[];
  values: unknown[][];
}

export type RunStatus =
  | 'ok'
  | 'error'
  | 'exit'
  | 'interrupted'
  | 'need-input'
  /** Stopped by the timeout or the Stop button; the runtime was restarted. */
  | 'timeout'
  | 'stopped'
  /** The runtime itself could not start (missing files, unsupported browser…). */
  | 'unavailable';

export interface RunResult {
  status: RunStatus;
  exitCode?: number;
  /** input() prompt when status is need-input. */
  prompt?: string;
  error?: PythonErrorInfo;
  tests?: TestResult[];
  /** SQL only: every result set, in order. */
  sql?: { sets: SqlResultSet[]; rowsModified: number; error?: string };
  durationMs: number;
  /** Message for the learner when status is timeout / stopped / unavailable. */
  note?: string;
}

export interface RunFile {
  name: string;
  content: string;
}

export interface PythonRunOptions {
  files: RunFile[];
  entry: string;
  mode?: 'run' | 'test';
  /** Extra test source (exercises): executed after the entry file, in the same namespace. */
  tests?: string;
  seed?: string;
  /** RunnableCell `setup`: a prelude module from /seeds/python/<name>.py. */
  setup?: string;
  /** Lines already typed for input(), consumed in order. */
  stdin?: string[];
  timeoutMs?: number;
  onOutput?: (chunk: OutputChunk) => void;
  /** Interactive input (only when SharedArrayBuffer is usable); resolve with the typed line. */
  onInput?: (prompt: string) => Promise<string | null>;
  onPhase?: (phase: 'loading' | 'running') => void;
  signal?: AbortSignal;
}
