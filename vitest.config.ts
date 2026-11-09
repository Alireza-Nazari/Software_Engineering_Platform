/// <reference types="vitest/config" />
// Vitest runs through Astro's Vite config so astro:* virtual modules and import.meta.glob work.
// Unit tests live in tests/unit/<team>/*.test.ts (each team owns its folder). Owner: foundation.
import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    include: ['tests/unit/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
    environment: 'node',
    // Teams opt into a DOM per file with: // @vitest-environment happy-dom (not installed) or
    // by using fake-indexeddb for Dexie tests (installed).
    testTimeout: 20_000,
    reporters: ['default'],
  },
});
