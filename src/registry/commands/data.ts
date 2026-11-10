/**
 * Command-palette commands contributed by the data team. Contract: src/contracts/commands.ts.
 * Kept tiny: real work is loaded with dynamic import() when a command runs.
 */
import type { CommandSpec } from '../../contracts/commands';
import { href } from '../../lib/paths';

export const commands: CommandSpec[] = [
  {
    id: 'data.export-backup',
    label: 'Download a full backup (JSON)',
    group: 'Data',
    icon: 'Download',
    keywords: ['export', 'backup', 'save', 'progress', 'restore'],
    run: async () => {
      const { downloadBackup } = await import('../../lib/backup');
      await downloadBackup();
    },
  },
  {
    id: 'data.export-notes',
    label: 'Export notes as Markdown',
    group: 'Data',
    icon: 'FileText',
    keywords: ['notes', 'markdown', 'export', 'highlights'],
    run: async () => {
      const [{ exportNotesMarkdown, downloadText, notesFileName }, { loadLessonIndex }] = await Promise.all([import('../../lib/backup'), import('../../lib/notes/lessons')]);
      const lessons = await loadLessonIndex();
      downloadText(notesFileName(), await exportNotesMarkdown((id) => lessons.get(id), location.origin), 'text/markdown');
    },
  },
  {
    id: 'data.import-backup',
    label: 'Restore from a backup…',
    group: 'Data',
    icon: 'Upload',
    keywords: ['import', 'restore', 'merge', 'backup'],
    href: href('/settings/#backup'),
  },
  {
    id: 'data.open-notes',
    label: 'Open lesson notes',
    group: 'Learn',
    icon: 'NotebookPen',
    keywords: ['notes', 'notebook', 'highlights', 'drawer'],
    run: () => {
      // On a lesson page the notes drawer listens for this event; elsewhere go to the Knowledge Base.
      if (document.querySelector('[data-lesson-id]')) window.dispatchEvent(new CustomEvent('sea:open-notes', { detail: { tab: 'notes' } }));
      else location.href = href('/knowledge/');
    },
  },
  {
    id: 'data.new-note',
    label: 'New note',
    group: 'Learn',
    icon: 'SquarePen',
    keywords: ['note', 'write', 'knowledge'],
    run: async () => {
      const { createNote } = await import('../../lib/notes');
      const lessonEl = document.querySelector<HTMLElement>('[data-lesson-id]');
      const n = await createNote({ lessonId: lessonEl?.dataset.lessonId, title: '' });
      if (lessonEl) window.dispatchEvent(new CustomEvent('sea:open-notes', { detail: { tab: 'notes', noteId: n.id } }));
      else location.href = `${href('/knowledge/')}?note=${encodeURIComponent(n.id)}`;
    },
  },
  { id: 'data.knowledge', label: 'Knowledge Base: notes, bookmarks, highlights', group: 'Go to', icon: 'NotebookPen', keywords: ['bookmarks', 'highlights', 'notes'], href: href('/knowledge/#bookmarks') },
  { id: 'data.settings-reading', label: 'Reading settings: font, size, width', group: 'Appearance', icon: 'Type', keywords: ['font', 'serif', 'size', 'width', 'reading'], href: href('/settings/#appearance') },
  { id: 'data.daily-goal', label: 'Set daily study goal', group: 'Learn', icon: 'Target', keywords: ['goal', 'minutes', 'daily', 'cards per day'], href: href('/settings/#learning') },
];
