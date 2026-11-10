/**
 * Type declarations for the runners tests only (@types/node and @types/sql.js are not
 * installed; see src/types/node-shim.d.ts). Delete together with that shim once @types/node is
 * added. Owner: runners.
 */
declare module 'node:child_process' {
  export function spawnSync(
    command: string,
    args?: string[],
    options?: { encoding?: 'utf8'; cwd?: string; env?: Record<string, string | undefined> },
  ): { status: number | null; stdout: string; stderr: string };
}

declare module 'sql.js' {
  interface QueryExecResult {
    columns: string[];
    values: (number | string | Uint8Array | null)[][];
  }
  interface Database {
    exec(sql: string): QueryExecResult[];
    close(): void;
  }
  interface SqlJsStatic {
    Database: new () => Database;
  }
  export default function initSqlJs(config?: { locateFile?: (file: string) => string }): Promise<SqlJsStatic>;
}

declare module '*/scripts/verify-code.mjs' {
  export function extractFences(text: string): { lang: string; meta: string; code: string; line: number; endLine: number }[];
  export function extractBlocks(text: string, file: string): Record<string, unknown>[];
}
