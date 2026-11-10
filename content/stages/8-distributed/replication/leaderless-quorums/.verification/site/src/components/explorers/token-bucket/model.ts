/**
 * Token-bucket rate limiter. Tokens refill continuously at `rate` per second up to `capacity`;
 * each request takes one token or is rejected. Lazy refill (computed on each request) is how
 * real limiters avoid timers. Pure functions. Owner: lab-sys.
 */

export interface BucketParams {
  capacity: number;
  /** Tokens added per second. */
  rate: number;
}

export interface Bucket {
  tokens: number;
  /** Simulated time of the last refill, ms. */
  last: number;
}

export interface Decision {
  bucket: Bucket;
  allowed: boolean;
  /** For rejected requests: ms until one token is available (a Retry-After hint). */
  retryAfterMs: number;
}

export function fresh(p: BucketParams, now = 0): Bucket {
  return { tokens: p.capacity, last: now };
}

export function refill(b: Bucket, p: BucketParams, now: number): Bucket {
  if (now <= b.last) return b;
  return { tokens: Math.min(p.capacity, b.tokens + ((now - b.last) / 1000) * p.rate), last: now };
}

export function take(b: Bucket, p: BucketParams, now: number, cost = 1): Decision {
  const r = refill(b, p, now);
  if (r.tokens >= cost) return { bucket: { ...r, tokens: r.tokens - cost }, allowed: true, retryAfterMs: 0 };
  const retryAfterMs = p.rate > 0 ? Math.ceil(((cost - r.tokens) / p.rate) * 1000) : Infinity;
  return { bucket: r, allowed: false, retryAfterMs };
}

/** Run a list of arrival times (ms, ascending) through a fresh bucket. */
export function simulate(p: BucketParams, arrivals: number[]): { allowed: number; rejected: number; decisions: boolean[] } {
  let b = fresh(p, arrivals[0] ?? 0);
  const decisions: boolean[] = [];
  for (const t of arrivals) {
    const d = take(b, p, t);
    b = d.bucket;
    decisions.push(d.allowed);
  }
  const allowed = decisions.filter(Boolean).length;
  return { allowed, rejected: decisions.length - allowed, decisions };
}

export type Traffic = 'manual' | 'steady' | 'bursty';

/** Arrival times in (from, to] for a traffic pattern with average `rps` requests per second. */
export function arrivalsBetween(traffic: Traffic, rps: number, from: number, to: number): number[] {
  if (traffic === 'manual' || rps <= 0) return [];
  const out: number[] = [];
  if (traffic === 'steady') {
    const gap = 1000 / rps;
    const first = Math.floor(from / gap) + 1;
    for (let k = first; k * gap <= to; k++) out.push(k * gap);
  } else {
    // A burst every 4 s carrying 4 s worth of traffic, spread over 200 ms.
    const period = 4000;
    const size = Math.max(1, Math.round(rps * 4));
    const startK = Math.floor(from / period);
    for (let k = startK; k * period <= to; k++) {
      for (let i = 0; i < size; i++) {
        const t = k * period + (i * 200) / size;
        if (t > from && t <= to) out.push(t);
      }
    }
  }
  return out;
}
