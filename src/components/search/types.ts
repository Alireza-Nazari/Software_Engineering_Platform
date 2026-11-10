/**
 * Props contract for the top-bar search trigger (owner: discover). FINAL — the shell passes
 * exactly these props; the discover team may ignore fields but not rename them.
 * Quick links are served as JSON (src/pages/search/quick-links.json.ts) and fetched on first
 * open, so they are not repeated in the HTML of every page.
 */
export interface QuickLink {
  label: string;
  href: string;
  /** Group label shown at the left of the row: "Go to", "Stage", "Lesson" … */
  group: string;
  /** Secondary text (description). */
  hint?: string;
  /** Lesson id (lesson links only), used to resolve note links to lesson URLs. */
  id?: string;
  /** Lesson display code ("1.01.15"), shown right-aligned. */
  code?: string;
  /** Stage number (stage and lesson links), for the stage color dot. */
  stage?: number;
  /** Lesson authoring status: unwritten lessons rank lower and carry a "Planned" badge. */
  status?: 'missing' | 'draft' | 'complete';
  /** Extra search words (module title, shortcut). */
  keywords?: string[];
  /** Display-only keyboard shortcut ("g d"). */
  shortcut?: string;
  /** Route icon (lucide name) for "Go to" links. */
  icon?: string;
}

export interface SearchTriggerProps {
  /** URL of a JSON array of QuickLink. */
  quickLinksUrl: string;
  /** Base URL of the site (import.meta.env.BASE_URL), for Pagefind at `${base}pagefind/`. */
  base: string;
}
