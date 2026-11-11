/** Command palette entries contributed by home. Contract: src/contracts/commands.ts. */
import type { CommandSpec } from '../../contracts/commands';
import { href } from '../../lib/paths';

export const commands: CommandSpec[] = [
  { id: 'home.not-started', label: 'Show lessons I have not started', group: 'Learn', icon: 'ListFilter', keywords: ['curriculum', 'mastery', 'filter'], href: href('/curriculum/?mastery=none&status=written') },
  { id: 'home.in-progress', label: 'Show lessons in progress', group: 'Learn', icon: 'ListFilter', keywords: ['curriculum', 'mastery', 'continue'], href: href('/curriculum/?mastery=active') },
  { id: 'home.written', label: 'Show written lessons only', group: 'Learn', icon: 'BookOpen', keywords: ['curriculum', 'complete', 'available'], href: href('/curriculum/?status=written') },
  { id: 'home.projects', label: 'Open capstone projects', group: 'Go to', icon: 'FolderKanban', keywords: ['milestones', 'capstone', 'portfolio'], href: href('/projects/') },
  { id: 'home.cheatsheets', label: 'Open cheat sheets', group: 'Go to', icon: 'FileText', keywords: ['print', 'summary', 'revision'], href: href('/cheatsheets/') },
  { id: 'home.coverage', label: 'Curriculum completeness', group: 'Go to', icon: 'ListChecks', keywords: ['coverage', 'syllabus', 'status'], href: href('/coverage/') },
];
