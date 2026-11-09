/**
 * Memory hierarchy model: approximate latency ladder (orders of magnitude, after the widely
 * cited "latency numbers every programmer should know") and a small fully-associative LRU
 * cache simulator over a 16 × 16 array of 4-byte integers with 64-byte lines.
 * Owner: lab-sys.
 */

export interface Level {
  id: string;
  name: string;
  /** Typical latency in nanoseconds (order of magnitude; varies by hardware). */
  ns: number;
  size: string;
  managedBy: string;
  note: string;
}

export const LEVELS: Level[] = [
  { id: 'reg', name: 'CPU register', ns: 0.3, size: '~100s of bytes', managedBy: 'compiler', note: 'One clock cycle at about 3 GHz. Operands of every instruction live here.' },
  { id: 'l1', name: 'L1 cache', ns: 1, size: '32–64 KB per core', managedBy: 'hardware', note: 'A few cycles. Split into instruction and data caches.' },
  { id: 'l2', name: 'L2 cache', ns: 4, size: '0.25–2 MB per core', managedBy: 'hardware', note: 'Around a dozen cycles.' },
  { id: 'l3', name: 'L3 cache', ns: 15, size: '8–64 MB shared', managedBy: 'hardware', note: 'Shared by all cores of a chip; latency grows with size.' },
  { id: 'ram', name: 'Main memory (DRAM)', ns: 100, size: '8–512 GB', managedBy: 'OS (virtual memory)', note: 'About 100× slower than L1. A cache miss here stalls the core for hundreds of cycles.' },
  { id: 'ssd', name: 'NVMe SSD random read', ns: 50_000, size: '0.5–8 TB', managedBy: 'OS (file system, page cache)', note: 'Tens of microseconds. Sequential reads are far faster per byte than random ones.' },
  { id: 'dc', name: 'Round trip in a data center', ns: 500_000, size: '—', managedBy: 'network stack', note: 'Half a millisecond: why chatty service-to-service calls add up.' },
  { id: 'hdd', name: 'Hard disk seek', ns: 5_000_000, size: '1–20 TB', managedBy: 'OS', note: 'Milliseconds: the head must physically move.' },
  { id: 'wan', name: 'Round trip across a continent', ns: 150_000_000, size: '—', managedBy: 'network', note: 'Bounded by the speed of light in fiber. Caching and CDNs exist to avoid it.' },
];

/** Format a nanosecond value with the natural unit. */
export function fmtNs(ns: number): string {
  if (ns < 1) return `${ns} ns`;
  if (ns < 1_000) return `${trim(ns)} ns`;
  if (ns < 1_000_000) return `${trim(ns / 1_000)} µs`;
  if (ns < 1_000_000_000) return `${trim(ns / 1_000_000)} ms`;
  return `${trim(ns / 1_000_000_000)} s`;
}

/** "If 1 ns were 1 second": human-scale duration. */
export function humanScale(ns: number): string {
  const s = ns;
  if (s < 60) return `${trim(s)} s`;
  if (s < 3_600) return `${trim(s / 60)} min`;
  if (s < 86_400) return `${trim(s / 3_600)} h`;
  if (s < 86_400 * 365) return `${trim(s / 86_400)} days`;
  return `${trim(s / (86_400 * 365))} years`;
}

function trim(n: number): string {
  const r = n >= 100 ? Math.round(n) : Math.round(n * 10) / 10;
  return r.toLocaleString('en-US');
}

/** Position (0–100) on a log10 scale from 0.1 ns to 1 s. */
export function logPct(ns: number): number {
  const lo = Math.log10(0.1);
  const hi = Math.log10(1e9);
  return Math.max(2, Math.min(100, ((Math.log10(ns) - lo) / (hi - lo)) * 100));
}

/* ------------------------------------------------------------------ cache simulator */

export const GRID = 16; // 16 × 16 ints; each row is one 64-byte cache line
export const ELEM_BYTES = 4;
export const LINE_BYTES = 64;
export const PER_LINE = LINE_BYTES / ELEM_BYTES; // 16

export type Pattern = 'row' | 'column' | 'random';

export interface Access {
  index: number;
  line: number;
  hit: boolean;
  /** Line evicted to make room, if any. */
  evicted: number | null;
}

export interface CacheRun {
  accesses: Access[];
  /** Lines resident after each access (most recent last). */
  resident: number[][];
}

export function accessOrder(pattern: Pattern, seed = 7): number[] {
  const n = GRID * GRID;
  switch (pattern) {
    case 'row':
      return Array.from({ length: n }, (_, i) => i);
    case 'column':
      return Array.from({ length: n }, (_, i) => (i % GRID) * GRID + Math.floor(i / GRID));
    case 'random': {
      let a = seed >>> 0;
      const rnd = () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      return Array.from({ length: n }, () => Math.floor(rnd() * n));
    }
  }
}

/** Fully associative cache with LRU replacement holding `capacity` lines. */
export function simulateCache(order: number[], capacity: number): CacheRun {
  const lru: number[] = [];
  const accesses: Access[] = [];
  const resident: number[][] = [];
  for (const index of order) {
    const line = Math.floor(index / PER_LINE);
    const pos = lru.indexOf(line);
    let evicted: number | null = null;
    const hit = pos !== -1;
    if (hit) lru.splice(pos, 1);
    else if (lru.length >= capacity) evicted = lru.shift() ?? null;
    lru.push(line);
    accesses.push({ index, line, hit, evicted });
    resident.push([...lru]);
  }
  return { accesses, resident };
}

export interface CacheStats {
  hits: number;
  misses: number;
  hitRate: number;
  /** Estimated time with hit = L1 latency and miss = DRAM latency. */
  ns: number;
}

export function stats(accesses: Access[], hitNs = 1, missNs = 100): CacheStats {
  const hits = accesses.filter((a) => a.hit).length;
  const misses = accesses.length - hits;
  return { hits, misses, hitRate: accesses.length ? hits / accesses.length : 0, ns: hits * hitNs + misses * missNs };
}
