/** Commands contributed by discover. Contract: src/contracts/commands.ts. Keep this file tiny. */
import type { CommandSpec } from '../../contracts/commands';
import { href } from '../../lib/paths';

export const commands: CommandSpec[] = [
  { id: 'discover.full-search', label: 'Search all lesson text', group: 'Help', icon: 'TextSearch', keywords: ['find', 'full text', 'pagefind'], href: href('/search/') },
  { id: 'discover.glossary', label: 'Look up a term in the glossary', group: 'Learn', icon: 'BookA', keywords: ['definition', 'term', 'dictionary'], href: href('/glossary/') },
  { id: 'discover.graph', label: 'Explore the knowledge graph', group: 'Learn', icon: 'Waypoints', keywords: ['map', 'prerequisites', 'dependencies', 'learning path'], href: href('/graph/') },
  { id: 'discover.resources', label: 'Browse references and resources', group: 'Learn', icon: 'Library', keywords: ['books', 'docs', 'links', 'reading'], href: href('/resources/') },
  {
    id: 'discover.clear-recent',
    label: 'Clear recent searches',
    group: 'Data',
    icon: 'History',
    keywords: ['history', 'palette', 'privacy'],
    run: async () => {
      const { clearRecent } = await import('../../lib/search/recent');
      clearRecent();
    },
  },
];
