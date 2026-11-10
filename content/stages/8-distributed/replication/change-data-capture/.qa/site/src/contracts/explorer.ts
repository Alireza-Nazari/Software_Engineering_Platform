/**
 * Explorer registry contract — FINAL. Owner: foundation. Implementations: lab-ds, lab-sys, pyviz.
 *
 * Add an explorer by creating ONE folder (no shared file is edited):
 *   src/components/explorers/<id>/index.tsx
 *     export const meta: ExplorerMeta = { id: '<id>', title: '…', … };
 *     export default function MyExplorer(props: ExplorerProps<MyInitial>) { … }
 * The folder name must equal meta.id (kebab-case). Folders starting with "_" are internal
 * (resolvable, hidden from the /lab gallery). The registry (src/lib/registries/explorers.ts)
 * discovers it with import.meta.glob; the client host code-splits each explorer.
 */
import type { ComponentType } from 'react';

export const EXPLORER_CATEGORIES = ['python', 'data-structures', 'algorithms', 'systems', 'networking', 'databases', 'architecture', 'distributed'] as const;
export type ExplorerCategory = (typeof EXPLORER_CATEGORIES)[number];

export const EXPLORER_CATEGORY_LABELS: Record<ExplorerCategory, string> = {
  python: 'Python',
  'data-structures': 'Data structures',
  algorithms: 'Algorithms',
  systems: 'Computer systems',
  networking: 'Networking',
  databases: 'Databases',
  architecture: 'Architecture',
  distributed: 'Distributed systems',
};

export interface ExplorerMeta {
  /** kebab-case, equals the folder name. */
  id: string;
  title: string;
  /** One sentence: what the learner can do with it. */
  summary: string;
  category: ExplorerCategory;
  /** Stage whose accent the explorer uses (0–9). */
  stage: number;
  /** Lesson ids that embed or relate to this explorer (feeds the gallery and the graph). */
  lessons?: string[];
  tags?: string[];
  /** Approximate height in px to reserve before hydration (avoids layout shift). Default 420. */
  height?: number;
  /** Owning team, for docs. */
  owner: 'lab-ds' | 'lab-sys' | 'pyviz' | 'foundation';
}

/** Props every explorer receives. `initial` holds the extra MDX props (JSON-serializable). */
export interface ExplorerProps<Initial extends Record<string, unknown> = Record<string, unknown>> {
  initial: Partial<Initial>;
  /** True when shown on its own /lab/<id>/ page (more room, extra controls allowed). */
  standalone?: boolean;
}

export interface ExplorerModule {
  meta: ExplorerMeta;
  default: ComponentType<ExplorerProps>;
}
