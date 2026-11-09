/**
 * Minimal Node type declarations. @types/node is NOT installed (dependency installs are frozen
 * for parallel teams; requested in docs/integration-notes/foundation.md). This shim covers
 * only what platform code and tests use. Delete this file once @types/node is added.
 * Owner: foundation.
 */
declare const process: {
  env: Record<string, string | undefined>;
  platform: string;
  argv: string[];
  cwd(): string;
  exitCode?: number;
};

declare module 'node:fs' {
  export function readFileSync(path: string | URL, encoding: 'utf8'): string;
  export function readFileSync(path: string | URL): Uint8Array;
  export function writeFileSync(path: string | URL, data: string | Uint8Array): void;
  export function existsSync(path: string | URL): boolean;
  export function mkdirSync(path: string | URL, opts?: { recursive?: boolean }): void;
  export function readdirSync(path: string | URL): string[];
  export function rmSync(path: string | URL, opts?: { recursive?: boolean; force?: boolean }): void;
  export function cpSync(src: string | URL, dest: string | URL, opts?: { recursive?: boolean }): void;
  export function mkdtempSync(prefix: string): string;
}
declare module 'node:os' {
  export function tmpdir(): string;
}
declare module 'node:path' {
  export function join(...parts: string[]): string;
  export function dirname(p: string): string;
  export function relative(from: string, to: string): string;
  export function resolve(...parts: string[]): string;
}
