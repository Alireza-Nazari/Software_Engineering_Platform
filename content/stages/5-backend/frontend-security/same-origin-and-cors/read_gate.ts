export type Mode = "cors" | "no-cors" | "same-origin";
export type Credentials = "omit" | "same-origin" | "include";
export type Outcome = { result: "readable" | "opaque" | "rejected"; why: string };
export type Request = { method?: string; customHeaders?: boolean; status?: number };

export function gate(
  page: string,
  target: string,
  mode: Mode,
  credentials: Credentials,
  response: Record<string, string>,
  request: Request = {},
): Outcome {
  const { method = "GET", customHeaders = false, status = 200 } = request;
  // A readable response can still be an HTTP error: fetch() resolves, and res.ok is false.
  const readable = (why: string): Outcome => ({
    result: "readable",
    why: status >= 400 ? `${why}; status ${status}, so res.ok is false` : why,
  });
  if (page === target) return readable("same origin");
  if (mode === "same-origin") return { result: "rejected", why: "mode forbids cross-origin" };
  if (mode === "no-cors") {
    // no-cors only allows GET, HEAD and POST with safelisted request headers.
    if (!["GET", "HEAD", "POST"].includes(method) || customHeaders) {
      return { result: "rejected", why: "no-cors allows only GET, HEAD, POST with safelisted headers (TypeError)" };
    }
    return { result: "opaque", why: "sent, but body and headers hidden" };
  }
  const allow = response["access-control-allow-origin"];
  if (allow === undefined) return { result: "rejected", why: "no Access-Control-Allow-Origin" };
  if (credentials === "include") {
    if (allow !== page) return { result: "rejected", why: "credentials need the exact origin" };
    if (response["access-control-allow-credentials"] !== "true") {
      return { result: "rejected", why: "credentials need Allow-Credentials: true" };
    }
    return readable("exact origin and credentials allowed");
  }
  if (allow === "*" || allow === page) return readable("origin allowed");
  return { result: "rejected", why: "response names another origin" };
}
