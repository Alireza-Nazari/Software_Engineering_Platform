/**
 * Back-of-the-envelope estimation for system design: traffic (QPS), storage and bandwidth from
 * a handful of assumptions. Decimal units (1 KB = 1000 B), as is usual in estimates.
 * Pure. Owner: lab-sys.
 */

export interface EstimateInput {
  /** Daily active users. */
  dau: number;
  /** Requests (reads + writes) per user per day. */
  actionsPerUser: number;
  /** Reads per write. */
  readsPerWrite: number;
  /** Peak traffic divided by average traffic. */
  peakFactor: number;
  /** Average stored object size, bytes (also the size of a read response). */
  objectBytes: number;
  /** How long data is kept, years. */
  retentionYears: number;
  /** Copies kept of every object. */
  replication: number;
  /** Requests per second one application server can handle. */
  perServerQps: number;
}

export interface Estimate {
  requestsPerDay: number;
  avgQps: number;
  peakQps: number;
  writeQps: number;
  readQps: number;
  peakWriteQps: number;
  peakReadQps: number;
  writesPerDay: number;
  storagePerDay: number;
  storageTotal: number;
  ingressBps: number;
  egressBps: number;
  peakEgressBps: number;
  servers: number;
}

export const SECONDS_PER_DAY = 86_400;

export function estimate(i: EstimateInput): Estimate {
  const requestsPerDay = i.dau * i.actionsPerUser;
  const avgQps = requestsPerDay / SECONDS_PER_DAY;
  const writeShare = 1 / (1 + Math.max(0, i.readsPerWrite));
  const writeQps = avgQps * writeShare;
  const readQps = avgQps - writeQps;
  const writesPerDay = requestsPerDay * writeShare;
  const storagePerDay = writesPerDay * i.objectBytes;
  const storageTotal = storagePerDay * 365 * i.retentionYears * i.replication;
  const peakQps = avgQps * i.peakFactor;
  return {
    requestsPerDay,
    avgQps,
    peakQps,
    writeQps,
    readQps,
    peakWriteQps: writeQps * i.peakFactor,
    peakReadQps: readQps * i.peakFactor,
    writesPerDay,
    storagePerDay,
    storageTotal,
    ingressBps: writeQps * i.objectBytes,
    egressBps: readQps * i.objectBytes,
    peakEgressBps: readQps * i.objectBytes * i.peakFactor,
    servers: Math.max(1, Math.ceil(peakQps / Math.max(1, i.perServerQps))),
  };
}

export interface Preset {
  id: string;
  label: string;
  input: EstimateInput;
  note: string;
}

export const PRESETS: Preset[] = [
  {
    id: 'shortener',
    label: 'URL shortener',
    input: { dau: 10_000_000, actionsPerUser: 10, readsPerWrite: 100, peakFactor: 3, objectBytes: 500, retentionYears: 5, replication: 3, perServerQps: 2_000 },
    note: 'Read-heavy: one link is created and then clicked many times. Storage stays small; caching the hot links matters most.',
  },
  {
    id: 'chat',
    label: 'Chat app',
    input: { dau: 50_000_000, actionsPerUser: 80, readsPerWrite: 1, peakFactor: 2, objectBytes: 200, retentionYears: 2, replication: 3, perServerQps: 5_000 },
    note: 'Write-heavy compared with most products: every message is a write, delivered roughly as often as it is sent.',
  },
  {
    id: 'photos',
    label: 'Photo sharing',
    input: { dau: 20_000_000, actionsPerUser: 50, readsPerWrite: 50, peakFactor: 3, objectBytes: 2_000_000, retentionYears: 10, replication: 3, perServerQps: 1_000 },
    note: 'Storage and bandwidth dominate: megabyte-sized objects kept for years. Media goes to object storage behind a CDN, not to the database.',
  },
];
