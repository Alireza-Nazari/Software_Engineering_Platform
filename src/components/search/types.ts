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
}

export interface SearchTriggerProps {
  /** URL of a JSON array of QuickLink. */
  quickLinksUrl: string;
  /** Base URL of the site (import.meta.env.BASE_URL), for Pagefind at `${base}pagefind/`. */
  base: string;
}
