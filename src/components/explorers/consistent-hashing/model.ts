/**
 * Consistent hashing with virtual nodes, compared with naive `hash(key) mod N` placement.
 * FNV-1a (32-bit) is used as a fast, deterministic, non-cryptographic hash. Owner: lab-sys.
 */

export const RING = 2 ** 32;

/** FNV-1a 32-bit hash of a string (UTF-16 code units, adequate for ASCII keys). */
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // final avalanche (murmur3 fmix32) so nearby strings spread around the ring
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export interface VNode {
  node: string;
  replica: number;
  pos: number;
}

export function buildRing(nodes: string[], vnodes: number): VNode[] {
  const ring: VNode[] = [];
  for (const node of nodes) for (let r = 0; r < vnodes; r++) ring.push({ node, replica: r, pos: fnv1a(`${node}#${r}`) });
  return ring.sort((a, b) => a.pos - b.pos);
}

/** First virtual node clockwise from the key's position (wrapping around). */
export function ownerOnRing(ring: VNode[], keyPos: number): VNode | undefined {
  if (ring.length === 0) return undefined;
  let lo = 0;
  let hi = ring.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (ring[mid]!.pos < keyPos) lo = mid + 1;
    else hi = mid;
  }
  return ring[lo % ring.length];
}

export function ownerModN(nodes: string[], keyPos: number): string | undefined {
  return nodes.length ? nodes[keyPos % nodes.length] : undefined;
}

export function makeKeys(n: number): { key: string; pos: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const key = `user:${i + 1}`;
    return { key, pos: fnv1a(key) };
  });
}

export interface Assignment {
  ring: Record<string, string>;
  modN: Record<string, string>;
}

export function assign(nodes: string[], vnodes: number, keys: { key: string; pos: number }[]): Assignment {
  const ring = buildRing(nodes, vnodes);
  const a: Assignment = { ring: {}, modN: {} };
  for (const k of keys) {
    a.ring[k.key] = ownerOnRing(ring, k.pos)?.node ?? '';
    a.modN[k.key] = ownerModN(nodes, k.pos) ?? '';
  }
  return a;
}

export function moved(before: Record<string, string>, after: Record<string, string>): number {
  return Object.keys(after).filter((k) => before[k] !== after[k]).length;
}

export function loads(nodes: string[], owners: Record<string, string>): Record<string, number> {
  const out = Object.fromEntries(nodes.map((n) => [n, 0])) as Record<string, number>;
  for (const o of Object.values(owners)) if (o in out) out[o]!++;
  return out;
}

/** Max load divided by the ideal (average) load; 1.0 is perfect balance. */
export function imbalance(load: Record<string, number>): number {
  const v = Object.values(load);
  if (!v.length) return 0;
  const avg = v.reduce((a, b) => a + b, 0) / v.length;
  return avg ? Math.max(...v) / avg : 0;
}

export const NODE_NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
