# ADR-0010: Pyodide and sql.js self-hosted under /runtimes/

- Status: accepted
- Decision: `scripts/copy-runtimes.mjs` (postinstall) copies Pyodide 314.0.7 (12.9 MB) and sql.js 1.15.2 (1.4 MB) from `node_modules` to `public/runtimes/` (gitignored) and writes `public/runtimes/manifest.json` with sizes and SHA-256. Runtimes load lazily on first use; never from a CDN.
- Foundation minimal runners: Python runs on the main thread (no timeout), SQL in sql.js, TypeScript transpiled by Sucrase and run in a throwaway Worker with a 5 s timeout. The runners team replaces this with Web Worker runtimes, timeouts, stdin and test runners (SPEC Part 12).
