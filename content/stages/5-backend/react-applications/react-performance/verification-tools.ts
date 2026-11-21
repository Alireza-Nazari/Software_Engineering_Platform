// Keep verification-only dependencies out of the application's package.json.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

export const toolDirectory = join(tmpdir(), 'react-performance-verification-1.2');
export const toolRequire = createRequire(join(toolDirectory, 'package.json'));
export function ensureTools(packages: Record<string, string>) {
  const missing = Object.entries(packages).filter(([name, version]) => {
    try { return toolRequire(`${name}/package.json`).version !== version; }
    catch { return true; }
  });
  if (!missing.length) return;
  mkdirSync(toolDirectory, { recursive: true });
  const result = spawnSync('npm', ['install', '--prefix', toolDirectory, '--no-audit',
    '--no-fund', '--cache', join(toolDirectory, 'npm-cache'),
    ...missing.map(([name, version]) => `${name}@${version}`)], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`Verification dependency install failed: ${result.stderr}`);
}
