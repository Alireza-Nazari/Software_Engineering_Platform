/**
 * Command palette entries contributed by the runners team. Contract: src/contracts/commands.ts.
 * (The playground route itself comes from src/config/nav.ts.)
 */
import type { CommandSpec } from '../../contracts/commands';
import { href } from '../../lib/paths';

const playground = href('/playground/');

export const commands: CommandSpec[] = [
  {
    id: 'runners.new-python',
    label: 'New Python scratch file in the playground',
    group: 'Learn',
    icon: 'FileCode2',
    keywords: ['python', 'scratch', 'repl'],
    run: async () => {
      const { encodeSnippet } = await import('../../lib/runners/share');
      location.href = `${playground}#${encodeSnippet({ lang: 'python', code: '', name: 'scratch.py' })}`;
    },
  },
  {
    id: 'runners.new-sql',
    label: 'New SQL query against the shop database',
    group: 'Learn',
    icon: 'Database',
    keywords: ['sql', 'sqlite', 'query', 'seed'],
    run: async () => {
      const { encodeSnippet } = await import('../../lib/runners/share');
      location.href = `${playground}#${encodeSnippet({ lang: 'sql', code: 'SELECT * FROM customers;\n', name: 'query.sql', setup: 'shop' })}`;
    },
  },
];
