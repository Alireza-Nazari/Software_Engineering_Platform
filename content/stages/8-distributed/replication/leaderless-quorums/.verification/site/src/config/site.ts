/** Site-wide constants. Owner: foundation. */
export const SITE = {
  name: 'SE Academy',
  tagline: 'An offline-first, zero-to-hero software engineering academy.',
  description:
    'A complete software engineering curriculum — Python, data structures, systems, databases, backend, architecture, infrastructure and distributed systems — that runs entirely on your device.',
  /** Storage keys shared between the no-flash head script and islands. */
  storage: {
    theme: 'sea:theme', // 'light' | 'dark' | 'system'
    reading: 'sea:reading', // JSON ReadingPrefs
    sidebar: 'sea:sidebar', // 'collapsed' | 'expanded'
  },
} as const;
