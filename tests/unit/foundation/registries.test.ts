import { describe, expect, it } from 'vitest';
import { getAllExplorers, getPublicExplorers, getExplorerMeta } from '../../../src/lib/registries/explorers';
import { getCommands } from '../../../src/lib/registries/commands';
import { ROUTES, DYNAMIC_ROUTES } from '../../../src/config/nav';
import { TEAMS } from '../../../src/config/teams';
import { EXPLORER_CATEGORIES } from '../../../src/contracts/explorer';

describe('explorer registry', () => {
  it('discovers explorers by folder and validates meta', () => {
    expect(getExplorerMeta('_sample')?.title).toMatch(/dynamic array/i);
    for (const m of getAllExplorers()) {
      expect(m.id).toMatch(/^_?[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(EXPLORER_CATEGORIES).toContain(m.category);
      expect(m.stage).toBeGreaterThanOrEqual(0);
      expect(m.stage).toBeLessThanOrEqual(9);
    }
  });
  it('hides internal explorers from the gallery', () => {
    expect(getPublicExplorers().some((m) => m.id.startsWith('_'))).toBe(false);
  });
});

describe('command registry', () => {
  it('merges team command files with unique ids', () => {
    const ids = getCommands().map((c) => c.id);
    expect(ids).toContain('foundation.theme-dark');
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('navigation config', () => {
  it('lists every SPEC Part 9 section with a unique key, path and a known owner', () => {
    const keys = ROUTES.map((r) => r.key);
    for (const k of ['dashboard', 'curriculum', 'lab', 'playground', 'knowledge', 'graph', 'projects', 'assessments', 'resources', 'search', 'coverage', 'settings', 'design']) expect(keys).toContain(k);
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(ROUTES.map((r) => r.path)).size).toBe(ROUTES.length);
    for (const r of [...ROUTES, ...DYNAMIC_ROUTES]) expect(TEAMS).toContain(r.owner);
    for (const r of ROUTES) expect(r.path).toMatch(/^\/([a-z-]+\/)*$/);
  });
});
