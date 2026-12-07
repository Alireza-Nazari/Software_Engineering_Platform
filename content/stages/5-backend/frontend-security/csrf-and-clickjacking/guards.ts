// Pure decision functions used by csrf_lab.ts. No server code here.

export type Headers = Record<string, string | undefined>;

const TRUSTED_ORIGINS = ["https://bank.example"];

/** Allow a state-changing request only if the browser says it came from our own site. */
export function sameSiteRequest(h: Headers): boolean {
  const fetchSite = h["sec-fetch-site"];
  if (fetchSite !== undefined) {
    // "none" means the user typed the URL or used a bookmark. Not an attack.
    return fetchSite === "same-origin" || fetchSite === "none";
  }
  // Older browsers: fall back to Origin. Compare the whole origin, never a prefix.
  const origin = h["origin"];
  if (origin !== undefined) {
    return TRUSTED_ORIGINS.includes(origin);
  }
  // No signal at all. Reject, because "missing" does not mean "safe".
  return false;
}

/** The two headers that stop other sites from framing a page. */
export function antiFramingHeaders(): Record<string, string> {
  return {
    "Content-Security-Policy": "frame-ancestors 'none'",
    "X-Frame-Options": "DENY",
  };
}
