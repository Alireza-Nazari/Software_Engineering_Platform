# ADR-0007: Learner data in Dexie; first-paint preferences in localStorage

- Status: accepted
- Decision: All learner data lives in IndexedDB through Dexie 4 with a versioned schema contract (`src/lib/db/schema.ts`, 14 tables, append-only migrations). Theme and reading preferences live in `localStorage` because the no-flash script must read them synchronously before first paint.
- Consequences: records carry `updatedAt` (and `deletedAt` for user-authored data) so backup import can merge newest-wins and list conflicts; device-local tables (`downloads`) are excluded from backups. Dexie is only ever loaded with dynamic `import()` from islands.
