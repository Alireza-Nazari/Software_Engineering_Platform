/** Command palette entries contributed by the review team. Contract: src/contracts/commands.ts. */
import type { CommandSpec } from '../../contracts/commands';
import { href } from '../../lib/paths';

export const commands: CommandSpec[] = [
  { id: 'review.start', label: 'Review due flashcards', group: 'Review', icon: 'Layers', keywords: ['flashcards', 'spaced repetition', 'fsrs', 'cards', 'due'], shortcut: 'g r', href: href('/review/') },
  { id: 'review.cards', label: 'Browse and edit flashcards', group: 'Review', icon: 'PencilLine', keywords: ['deck', 'cards', 'edit', 'custom card', 'suspend'], href: href('/review/?tab=cards') },
  { id: 'review.stats', label: 'Review statistics', group: 'Review', icon: 'Gauge', keywords: ['forecast', 'retention', 'streak'], href: href('/review/?tab=stats') },
  { id: 'review.preferences', label: 'Review preferences', group: 'Review', icon: 'Settings', keywords: ['new cards per day', 'retention', 'limits'], href: href('/review/?tab=settings') },
  { id: 'review.assessments', label: 'Assessments and exams', group: 'Review', icon: 'ListChecks', keywords: ['quiz', 'exam', 'topic quiz', 'test'], href: href('/assessments/') },
  { id: 'review.report', label: 'Mastery report', group: 'Review', icon: 'ClipboardCheck', keywords: ['gaps', 'weak topics', 'recommendations', 'progress'], href: href('/assessments/report/') },
];
