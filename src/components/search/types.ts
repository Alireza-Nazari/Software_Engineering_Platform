/**
 * Props contract for the top-bar search trigger (owner: discover). FINAL — the shell
 * passes exactly these props; the discover team may ignore fields but not rename them.
 */
export interface QuickLink {
  label: string;
  href: string;
  /** Group label shown at the left of the row: "Go to", "Stage", … */
  group: string;
  /** Secondary text (description). */
  hint?: string;
}

export interface SearchTriggerProps {
  quickLinks: QuickLink[];
}
