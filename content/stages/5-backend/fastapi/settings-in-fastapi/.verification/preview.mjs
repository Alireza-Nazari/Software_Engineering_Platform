import { mkdirSync, realpathSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { dev } from 'astro';
const repo = process.cwd();
const scratch = resolve('content/stages/5-backend/fastapi/settings-in-fastapi/.verification');
mkdirSync(`${scratch}/site`, { recursive: true });
process.env.ASTRO_TELEMETRY_DISABLED = '1';
process.env.SEA_CONTENT_DIR = `${repo}/content/stages`;
process.env.SEA_PROJECTS_DIR = `${repo}/content/projects`;
await dev({
  root: `${scratch}/site`,
  configFile: relative(`${scratch}/site`, `${repo}/astro.config.mjs`),
  srcDir: `${repo}/src`,
  publicDir: `${repo}/public`,
  cacheDir: `${scratch}/astro-cache`,
  outDir: `${scratch}/dist`,
  server: { host: '127.0.0.1', port: 4387 },
  vite: {
    cacheDir: `${scratch}/vite-cache`,
    server: { fs: { allow: [repo, realpathSync(`${repo}/node_modules`)] } },
  },
});
