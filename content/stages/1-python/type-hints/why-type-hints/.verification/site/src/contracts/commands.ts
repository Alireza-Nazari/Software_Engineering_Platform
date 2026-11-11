/**
 * Command palette registry — FINAL. Owner: foundation; palette implementation: discover.
 * A team contributes commands by adding src/registry/commands/<team>.ts exporting
 *   export const commands: CommandSpec[] = [ … ];
 * The palette loads all of them through src/lib/registries/commands.ts (import.meta.glob).
 * Commands are client-side: keep these files tiny and free of heavy imports (use `run` with
 * dynamic import() for real work).
 */
export interface CommandSpec {
  /** Unique, namespaced: "data.export-backup". */
  id: string;
  label: string;
  group: 'Go to' | 'Learn' | 'Review' | 'Data' | 'Appearance' | 'Offline' | 'Help';
  /** Search keywords beyond the label. */
  keywords?: string[];
  /** lucide-react icon name (resolved by the palette). */
  icon?: string;
  /** Shortcut hint, e.g. "g d". Display only. */
  shortcut?: string;
  /** Either navigate… */
  href?: string;
  /** …or run an action. */
  run?: () => void | Promise<void>;
}
