/**
 * DNS resolution model: a stub resolver asks a recursive resolver, which walks the hierarchy
 * root → TLD → authoritative unless its cache already holds the answer or a referral.
 * Addresses are from the documentation ranges (RFC 5737). Owner: lab-sys.
 */

export type DnsNode = 'stub' | 'resolver' | 'root' | 'tld' | 'auth';
export type CacheState = 'cold' | 'warm-tld' | 'warm-answer';

export interface DnsRecord {
  name: string;
  type: 'A' | 'NS';
  value: string;
  ttl: number;
}

export interface DnsStep {
  from: DnsNode;
  to: DnsNode;
  label: string;
  detail: string;
  kind: 'query' | 'referral' | 'answer' | 'cached';
  explain: string;
  records: DnsRecord[];
  /** Assumed one-way network latency of this message in ms. */
  ms: number;
}

export interface ParsedName {
  ok: boolean;
  error?: string;
  fqdn: string;
  labels: string[];
  tld: string;
  zone: string;
}

const LABEL_RE = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

/** Validate a hostname (letters, digits, hyphens; labels ≤ 63; total ≤ 253) and find its zones. */
export function parseName(input: string): ParsedName {
  const raw = input.trim().toLowerCase().replace(/\.$/, '');
  const labels = raw.split('.');
  const bad = (error: string): ParsedName => ({ ok: false, error, fqdn: raw, labels, tld: '', zone: '' });
  if (!raw) return bad('Type a hostname such as www.example.com.');
  if (raw.length > 253) return bad('A name can be at most 253 characters.');
  if (labels.length < 2) return bad('Use at least two labels, for example example.com.');
  for (const l of labels) {
    if (!l) return bad('Empty label: two dots in a row.');
    if (l.length > 63) return bad(`Label "${l.slice(0, 12)}…" is longer than 63 characters.`);
    if (!LABEL_RE.test(l)) return bad(`Label "${l}" may only contain letters, digits and inner hyphens.`);
  }
  if (/^\d+$/.test(labels.at(-1)!)) return bad('A top-level domain cannot be all digits.');
  const tld = labels.at(-1)!;
  const zone = labels.slice(-2).join('.');
  return { ok: true, fqdn: raw, labels, tld, zone };
}

const LAT = { stub: 8, root: 18, tld: 24, auth: 32 };
export const ANSWER_IP = '203.0.113.10';
export const TLD_IP = '192.0.2.30';
export const AUTH_IP = '198.51.100.53';

export function resolveSteps(name: ParsedName, cache: CacheState): DnsStep[] {
  const q = name.fqdn;
  const tld = name.tld;
  const zone = name.zone;
  const tldNs = `a.nic.${tld}`;
  const authNs = `ns1.${zone}`;
  const steps: DnsStep[] = [];

  steps.push({
    from: 'stub',
    to: 'resolver',
    label: 'Query A?',
    detail: q,
    kind: 'query',
    ms: LAT.stub,
    records: [],
    explain: `Your program calls getaddrinfo("${q}"). The operating system's stub resolver checks its own cache and /etc/hosts, then sends one UDP packet to port 53 of the configured recursive resolver (your router, ISP or a public resolver) with "recursion desired" set: "do all the work and give me the final answer".`,
  });

  if (cache === 'warm-answer') {
    steps.push({
      from: 'resolver',
      to: 'stub',
      label: 'Answer (cached)',
      detail: `A ${ANSWER_IP}`,
      kind: 'cached',
      ms: LAT.stub,
      records: [{ name: q, type: 'A', value: ANSWER_IP, ttl: 2_741 }],
      explain: `Someone asked recently, so the resolver answers from its cache. The TTL counts down from the original 3600 s (here 2741 s remain); when it reaches zero the record is evicted and the next lookup walks the hierarchy again. This is why DNS changes take "up to TTL" to propagate.`,
    });
    return steps;
  }

  if (cache === 'cold') {
    steps.push({
      from: 'resolver',
      to: 'root',
      label: 'Query A?',
      detail: q,
      kind: 'query',
      ms: LAT.root,
      records: [],
      explain: 'The resolver knows nothing about this name, but it ships with the addresses of the 13 root server names (a.root-servers.net … m.root-servers.net, served by hundreds of anycast instances). It asks a root server the full question.',
    });
    steps.push({
      from: 'root',
      to: 'resolver',
      label: `Referral: ${tld}.`,
      detail: `NS ${tldNs}`,
      kind: 'referral',
      ms: LAT.root,
      records: [
        { name: `${tld}.`, type: 'NS', value: tldNs, ttl: 172_800 },
        { name: tldNs, type: 'A', value: TLD_IP, ttl: 172_800 },
      ],
      explain: `The root does not know the answer. It returns a referral: the name servers for ".${tld}" plus their addresses ("glue" records) so the resolver can contact them. Referrals carry long TTLs (two days), so the root is rarely asked twice.`,
    });
  }

  steps.push({
    from: 'resolver',
    to: 'tld',
    label: 'Query A?',
    detail: q,
    kind: 'query',
    ms: LAT.tld,
    records: [],
    explain: cache === 'warm-tld' ? `The resolver already has the ".${tld}" name servers cached from an earlier lookup, so it skips the root and goes straight to the TLD server.` : `Same question, now to a ".${tld}" TLD server.`,
  });
  steps.push({
    from: 'tld',
    to: 'resolver',
    label: `Referral: ${zone}.`,
    detail: `NS ${authNs}`,
    kind: 'referral',
    ms: LAT.tld,
    records: [
      { name: `${zone}.`, type: 'NS', value: authNs, ttl: 172_800 },
      { name: authNs, type: 'A', value: AUTH_IP, ttl: 172_800 },
    ],
    explain: `The TLD server knows which name servers the registrar delegated "${zone}" to and refers the resolver there. This delegation is what you change when you "point a domain" at a new DNS provider.`,
  });
  steps.push({
    from: 'resolver',
    to: 'auth',
    label: 'Query A?',
    detail: q,
    kind: 'query',
    ms: LAT.auth,
    records: [],
    explain: `The resolver asks the authoritative server for "${zone}", the one that actually holds the zone file.`,
  });
  steps.push({
    from: 'auth',
    to: 'resolver',
    label: 'Answer (AA)',
    detail: `A ${ANSWER_IP}`,
    kind: 'answer',
    ms: LAT.auth,
    records: [{ name: q, type: 'A', value: ANSWER_IP, ttl: 3_600 }],
    explain: `An authoritative answer (the AA flag is set) with a TTL chosen by the zone owner: ${q} has address ${ANSWER_IP} for the next 3600 seconds.`,
  });
  steps.push({
    from: 'resolver',
    to: 'stub',
    label: 'Answer',
    detail: `A ${ANSWER_IP}`,
    kind: 'answer',
    ms: LAT.stub,
    records: [{ name: q, type: 'A', value: ANSWER_IP, ttl: 3_600 }],
    explain: 'The resolver caches every record it learned (answer and referrals) and returns the address. Only now can the browser open a TCP connection to it.',
  });
  return steps;
}

/** Cumulative latency in ms up to and including step i. */
export function elapsedMs(steps: DnsStep[], i: number): number {
  return steps.slice(0, i + 1).reduce((a, s) => a + s.ms, 0);
}

/** Resolver cache contents after step i (records learned by the resolver), deduplicated. */
export function resolverCache(steps: DnsStep[], i: number, cache: CacheState, name: ParsedName): DnsRecord[] {
  const out = new Map<string, DnsRecord>();
  if (cache !== 'cold') {
    out.set(`${name.tld}.|NS`, { name: `${name.tld}.`, type: 'NS', value: `a.nic.${name.tld}`, ttl: 98_112 });
  }
  if (cache === 'warm-answer') out.set(`${name.fqdn}|A`, { name: name.fqdn, type: 'A', value: ANSWER_IP, ttl: 2_741 });
  steps.slice(0, i + 1).forEach((s) => {
    if (s.to === 'resolver') s.records.forEach((r) => out.set(`${r.name}|${r.type}`, r));
  });
  return [...out.values()];
}
