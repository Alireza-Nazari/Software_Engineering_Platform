// Helpers used by csp_lab.ts in the same folder.
// A teaching model of two browser checks. Real browsers implement the full CSP and SRI specifications.
import { createHash } from "node:crypto";

export type Policy = Map<string, string[]>;
type Algo = "sha256" | "sha384" | "sha512";

// Split a Content-Security-Policy header into { directive -> source list }.
export function parsePolicy(header: string): Policy {
  const policy: Policy = new Map();
  for (const part of header.split(";")) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    const [name, ...sources] = tokens;
    // The first copy of a directive wins; later copies are ignored.
    if (!policy.has(name.toLowerCase())) policy.set(name.toLowerCase(), sources);
  }
  return policy;
}

export interface Script {
  inlineBody?: string; // set for an inline <script>
  src?: string; // set for <script src>
  nonce?: string; // value of the nonce attribute, if any
}

export interface Decision {
  allowed: boolean;
  reason: string;
}

// The base64 hash of an inline script body, written the way a CSP header expects it.
export function cspHash(body: string, algo: Algo = "sha256"): string {
  return `'${algo}-${createHash(algo).update(body, "utf8").digest("base64")}'`;
}

// Decide whether a script may run. Simplified: no 'strict-dynamic' and no wildcards.
export function checkScript(header: string, script: Script, pageOrigin: string): Decision {
  const policy = parsePolicy(header);
  // script-src falls back to default-src. With neither, the policy does not restrict scripts.
  const sources = policy.get("script-src") ?? policy.get("default-src");
  if (!sources) return { allowed: true, reason: "no script-src or default-src" };
  if (sources.includes("'none'")) return { allowed: false, reason: "'none' blocks every script" };

  const nonces = sources.filter((s) => s.startsWith("'nonce-"));
  const hashes = sources.filter((s) => /^'sha(256|384|512)-/.test(s));
  const nonceOk = script.nonce !== undefined && nonces.includes(`'nonce-${script.nonce}'`);

  if (script.inlineBody !== undefined) {
    if (nonceOk) return { allowed: true, reason: "nonce matches" };
    const body = script.inlineBody;
    if ((["sha256", "sha384", "sha512"] as Algo[]).some((a) => hashes.includes(cspHash(body, a)))) {
      return { allowed: true, reason: "hash matches" };
    }
    // 'unsafe-inline' only counts when the policy has no nonce and no hash.
    if (sources.includes("'unsafe-inline'") && nonces.length === 0 && hashes.length === 0) {
      return { allowed: true, reason: "'unsafe-inline'" };
    }
    return { allowed: false, reason: "inline script has no matching nonce or hash" };
  }

  const url = new URL(script.src ?? "", pageOrigin);
  if (nonceOk) return { allowed: true, reason: "nonce matches" };
  for (const source of sources) {
    if (source === "'self'" && url.origin === pageOrigin) return { allowed: true, reason: "'self'" };
    if (source === url.protocol) return { allowed: true, reason: `scheme ${source}` };
    if (!source.startsWith("'") && source.includes("://") && new URL(source).origin === url.origin) {
      return { allowed: true, reason: `host ${source}` };
    }
  }
  return { allowed: false, reason: `${url.origin} is not in the source list` };
}

// The value for an integrity attribute: algorithm, a dash, and the base64 digest.
export function sriValue(bytes: Uint8Array | string, algo: Algo = "sha384"): string {
  return `${algo}-${createHash(algo).update(bytes).digest("base64")}`;
}

// What a browser does with an integrity attribute: only the hashes of the strongest
// algorithm listed count, and the file is used if any one of those matches.
export function sriMatches(bytes: Uint8Array | string, integrity: string): boolean {
  const rank = ["sha256", "sha384", "sha512"];
  const tokens = integrity
    .split(/\s+/)
    .filter((t) => rank.includes(t.split("-")[0]));
  const strongest = Math.max(-1, ...tokens.map((t) => rank.indexOf(t.split("-")[0])));
  return tokens
    .filter((t) => rank.indexOf(t.split("-")[0]) === strongest)
    .some((t) => sriValue(bytes, t.split("-")[0] as Algo) === t);
}
