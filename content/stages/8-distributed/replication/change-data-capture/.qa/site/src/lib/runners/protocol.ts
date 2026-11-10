/**
 * Message protocol between the runner clients (main thread) and the workers in src/workers/.
 * Owner: runners.
 */
import type { OutputChunk, RunResult, RunFile, SqlResultSet } from './types';

// ------------------------------------------------------------------ Python worker

export interface PyInitMessage {
  type: 'init';
  /** Absolute URL of the Pyodide folder (ends with "/"). */
  indexURL: string;
  /** Uint8Array(1) on a SharedArrayBuffer: write 2 to raise KeyboardInterrupt. */
  interrupt?: SharedArrayBuffer;
  /** Int32Array(2) control + UTF-8 payload buffer for blocking input(). */
  stdinControl?: SharedArrayBuffer;
  stdinData?: SharedArrayBuffer;
}

export interface PyRunMessage {
  type: 'run';
  id: number;
  files: RunFile[];
  entry: string;
  mode: 'run' | 'test';
  tests?: string;
  seed?: string;
  setup?: { name: string; code: string };
  stdin: string[];
  /** true: input() past the queued lines blocks on the SharedArrayBuffer (interactive). */
  interactive: boolean;
}

export type PyToMain =
  | { type: 'ready'; version: string; python: string }
  | { type: 'init-error'; message: string }
  | { type: 'output'; id: number; chunk: OutputChunk }
  | { type: 'input-request'; id: number; prompt: string }
  | { type: 'done'; id: number; result: RunResult };

/** Layout of the stdin control buffer (Int32Array). */
export const STDIN_FLAG = 0; // 0 = waiting, 1 = line ready, 2 = EOF
export const STDIN_LENGTH = 1; // byte length of the UTF-8 line in stdinData
export const STDIN_BYTES = 64 * 1024;

// ------------------------------------------------------------------ SQL worker

export interface SqlRunMessage {
  type: 'run';
  id: number;
  sql: string;
  seedSql?: string;
}

export type SqlToMain =
  | { type: 'ready' }
  | { type: 'init-error'; message: string }
  | { type: 'done'; id: number; sets: SqlResultSet[]; rowsModified: number; error?: string; durationMs: number };

// ------------------------------------------------------------------ TS worker

export interface TsRunMessage {
  type: 'run';
  id: number;
  code: string;
}

export type TsToMain =
  | { type: 'output'; id: number; chunk: OutputChunk }
  | { type: 'done'; id: number; ok: boolean; durationMs: number };
