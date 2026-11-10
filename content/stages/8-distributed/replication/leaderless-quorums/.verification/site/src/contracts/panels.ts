/**
 * Panel surfaces — FINAL. Lets several teams contribute UI to a page owned by one team without
 * editing it. A panel is an .astro file in src/panels/<surface>/ named NN-<team>-<name>.astro;
 * the surface page renders all panels of its surface sorted by filename.
 *
 *   surface        rendered by                              typical contributors
 *   dashboard      src/pages/index.astro (home)             review (due cards), data (activity), home
 *   settings       src/pages/settings/index.astro (data)    data, review (learning prefs), offline (downloads)
 *   lesson-end     lesson route, after the content          data (mark complete), review (cards due)
 *   knowledge      src/pages/knowledge/index.astro (data)   review (cards), discover (glossary links)
 *
 * Each panel file may export `const panel: PanelMeta` (optional) and receives PanelProps.
 * Owner: foundation.
 */
export const PANEL_SURFACES = ['dashboard', 'settings', 'lesson-end', 'knowledge'] as const;
export type PanelSurface = (typeof PANEL_SURFACES)[number];

export interface PanelMeta {
  /** Section title (settings uses it for the side navigation). */
  title: string;
  /** Anchor id for in-page navigation. */
  id: string;
  /** Grid span on the dashboard: 1 (third), 2 (two thirds) or 3 (full width). Default 1. */
  span?: 1 | 2 | 3;
}

export interface PanelProps {
  /** Present on the lesson-end surface. */
  lessonId?: string;
}
