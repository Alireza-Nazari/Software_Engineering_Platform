/**
 * Navigation config — FINAL route map (SPEC Part 9). Owner: foundation.
 * Drives the sidebar, the command palette's "Go to" commands, breadcrumbs and route stubs.
 * Every route listed here exists as a page file owned by the named team. Teams do not edit
 * this file; they replace the page file they own (see docs/CONTRACTS.md §Routes).
 * Icons are lucide-react export names, resolved by src/components/ui/Icon.tsx.
 */
import type { TeamId } from './teams';

export interface NavRoute {
  /** Stable key, also used by tests. */
  key: string;
  /** Path with trailing slash, without base. */
  path: string;
  label: string;
  description: string;
  icon: string;
  group: 'learn' | 'practice' | 'knowledge' | 'system';
  owner: TeamId;
  /** Shown in the sidebar primary navigation. */
  sidebar: boolean;
  /** Optional keyboard shortcut hint shown in the palette (e.g. "g d"). */
  shortcut?: string;
}

export const NAV_GROUP_LABELS: Record<NavRoute['group'], string> = {
  learn: 'Learn',
  practice: 'Practice',
  knowledge: 'Knowledge',
  system: 'Academy',
};

export const ROUTES: NavRoute[] = [
  { key: 'dashboard', path: '/', label: 'Dashboard', description: 'Progress, review queue and what to study next.', icon: 'LayoutDashboard', group: 'learn', owner: 'home', sidebar: true, shortcut: 'g d' },
  { key: 'curriculum', path: '/curriculum/', label: 'Curriculum', description: 'All stages, modules and lessons with status and filters.', icon: 'Map', group: 'learn', owner: 'home', sidebar: true, shortcut: 'g c' },
  { key: 'review', path: '/review/', label: 'Review', description: "Today's spaced-repetition queue.", icon: 'Layers', group: 'learn', owner: 'review', sidebar: true, shortcut: 'g r' },
  { key: 'assessments', path: '/assessments/', label: 'Assessments', description: 'Entry assessments, stage exams, mock interviews and mastery reports.', icon: 'ClipboardCheck', group: 'learn', owner: 'review', sidebar: true },
  { key: 'lab', path: '/lab/', label: 'Visual Lab', description: 'Interactive explorers for data structures, algorithms and systems.', icon: 'FlaskConical', group: 'practice', owner: 'lab-ds', sidebar: true, shortcut: 'g l' },
  { key: 'playground', path: '/playground/', label: 'Playground', description: 'Python, SQL and TypeScript editor that runs offline.', icon: 'SquareTerminal', group: 'practice', owner: 'runners', sidebar: true, shortcut: 'g p' },
  { key: 'projects', path: '/projects/', label: 'Projects', description: 'The evolving capstone and independent projects with milestones.', icon: 'FolderKanban', group: 'practice', owner: 'home', sidebar: true },
  { key: 'knowledge', path: '/knowledge/', label: 'Knowledge Base', description: 'Your notes, bookmarks, highlights and cards.', icon: 'NotebookPen', group: 'knowledge', owner: 'data', sidebar: true, shortcut: 'g k' },
  { key: 'glossary', path: '/glossary/', label: 'Glossary', description: 'Every defined term with backlinks to its lessons.', icon: 'BookA', group: 'knowledge', owner: 'discover', sidebar: true },
  { key: 'graph', path: '/graph/', label: 'Knowledge Graph', description: 'Zoomable map of concepts, prerequisites and learning paths.', icon: 'Waypoints', group: 'knowledge', owner: 'discover', sidebar: true },
  { key: 'resources', path: '/resources/', label: 'Resources', description: 'Every reference across the academy, filterable.', icon: 'Library', group: 'knowledge', owner: 'discover', sidebar: true },
  { key: 'cheatsheets', path: '/cheatsheets/', label: 'Cheat Sheets', description: 'Printable stage and module cheat sheets.', icon: 'FileText', group: 'knowledge', owner: 'home', sidebar: true },
  { key: 'search', path: '/search/', label: 'Search', description: 'Full-text offline search (also on ⌘K).', icon: 'Search', group: 'knowledge', owner: 'discover', sidebar: false },
  { key: 'coverage', path: '/coverage/', label: 'Curriculum Completeness', description: 'Coverage of every syllabus item by written lessons.', icon: 'ListChecks', group: 'system', owner: 'home', sidebar: true },
  { key: 'settings', path: '/settings/', label: 'Settings', description: 'Theme, reading, learning preferences, offline downloads and backups.', icon: 'Settings', group: 'system', owner: 'data', sidebar: true, shortcut: 'g s' },
  { key: 'design', path: '/design/', label: 'Design System', description: 'Every token and component.', icon: 'Palette', group: 'system', owner: 'foundation', sidebar: true },
  { key: 'legend', path: '/design/legend/', label: 'Diagram Legend', description: 'The visual language used by every diagram.', icon: 'Shapes', group: 'system', owner: 'foundation', sidebar: false },
  { key: 'about', path: '/about/', label: 'About', description: 'What SE Academy is, privacy and content version.', icon: 'Info', group: 'system', owner: 'foundation', sidebar: false },
  { key: 'offline', path: '/offline/', label: 'Offline', description: 'Shown by the service worker when a page is not cached.', icon: 'WifiOff', group: 'system', owner: 'offline', sidebar: false },
];

/**
 * Dynamic route families (not individually listed above):
 *   /learn/<stageDir>/                     stage overview           owner: home
 *   /learn/<stageDir>/<module>/            module page              owner: home
 *   /learn/<stageDir>/<module>/<lesson>/   lesson or "not yet written" owner: foundation (layout) — content teams own the MDX
 *   /cheatsheets/<stageDir>/[<module>/]    cheat sheets             owner: home
 *   /lab/<explorerId>/                     single explorer page     owner: lab-ds
 *   /projects/<slug>/                      project guide            owner: home
 *   /assessments/<...>/                    exams and reports        owner: review
 */
export const DYNAMIC_ROUTES = [
  { pattern: '/learn/[stage]/', owner: 'home' },
  { pattern: '/learn/[stage]/[module]/', owner: 'home' },
  { pattern: '/learn/[stage]/[module]/[lesson]/', owner: 'foundation' },
  { pattern: '/cheatsheets/[...path]/', owner: 'home' },
  { pattern: '/lab/[id]/', owner: 'lab-ds' },
  { pattern: '/projects/[slug]/', owner: 'home' },
  { pattern: '/assessments/[...path]/', owner: 'review' },
] as const satisfies readonly { pattern: string; owner: TeamId }[];

export function routeByKey(key: string): NavRoute | undefined {
  return ROUTES.find((r) => r.key === key);
}
