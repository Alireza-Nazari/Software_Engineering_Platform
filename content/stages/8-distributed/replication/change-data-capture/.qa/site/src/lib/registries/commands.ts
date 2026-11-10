/**
 * Command registry (client-safe): merges src/registry/commands/<team>.ts files. The palette
 * (owner: discover) calls getCommands(). Contract: src/contracts/commands.ts. Owner: foundation.
 */
import type { CommandSpec } from '../../contracts/commands';

const files = import.meta.glob<CommandSpec[]>('../../registry/commands/*.ts', { eager: true, import: 'commands' });

export function getCommands(): CommandSpec[] {
  const seen = new Set<string>();
  const out: CommandSpec[] = [];
  for (const [path, list] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
    for (const c of list ?? []) {
      if (seen.has(c.id)) {
        console.warn(`[commands] duplicate id "${c.id}" in ${path}`);
        continue;
      }
      seen.add(c.id);
      out.push(c);
    }
  }
  return out;
}
