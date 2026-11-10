/** Offline commands for the Cmd-K palette. Contract: src/contracts/commands.ts. Owner: offline. */
import type { CommandSpec } from '../../contracts/commands';
import { href } from '../../lib/paths';

export const commands: CommandSpec[] = [
  {
    id: 'offline.manage-downloads',
    label: 'Manage offline downloads',
    group: 'Offline',
    icon: 'HardDriveDownload',
    keywords: ['offline', 'download', 'storage', 'cache', 'stage'],
    href: href('/settings/#offline'),
  },
  {
    id: 'offline.download-everything',
    label: 'Download everything for offline use',
    group: 'Offline',
    icon: 'Download',
    keywords: ['offline', 'download', 'all', 'stages', 'runtime'],
    // The download manager on the settings page starts the queue (downloads run in the page,
    // so they must start where the learner can watch them).
    href: href('/settings/?offline=download-all#offline'),
  },
  {
    id: 'offline.check-updates',
    label: 'Check for updates',
    group: 'Offline',
    icon: 'RefreshCw',
    keywords: ['update', 'version', 'refresh', 'service worker'],
    run: async () => {
      const { checkForUpdate } = await import('../../components/offline/lib/sw-client');
      await checkForUpdate();
    },
  },
];
