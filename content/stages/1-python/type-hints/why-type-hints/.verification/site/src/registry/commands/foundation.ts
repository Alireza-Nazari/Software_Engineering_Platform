/** Appearance commands contributed by foundation. Contract: src/contracts/commands.ts. */
import type { CommandSpec } from '../../contracts/commands';
import { setThemePref } from '../../lib/prefs';

export const commands: CommandSpec[] = [
  { id: 'foundation.theme-light', label: 'Use light theme', group: 'Appearance', icon: 'Sun', keywords: ['theme', 'appearance'], run: () => setThemePref('light') },
  { id: 'foundation.theme-dark', label: 'Use dark theme', group: 'Appearance', icon: 'Moon', keywords: ['theme', 'appearance'], run: () => setThemePref('dark') },
  { id: 'foundation.theme-system', label: 'Match system theme', group: 'Appearance', icon: 'Monitor', keywords: ['theme', 'appearance', 'auto'], run: () => setThemePref('system') },
];
