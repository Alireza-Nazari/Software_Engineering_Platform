/** Team identifiers used in ownership metadata (docs/CONTRACTS.md §Ownership). Owner: foundation. */
export const TEAMS = [
  'foundation',
  'data',
  'review',
  'runners',
  'pyviz',
  'lab-ds',
  'lab-sys',
  'discover',
  'home',
  'offline',
  'content',
] as const;

export type TeamId = (typeof TEAMS)[number];
