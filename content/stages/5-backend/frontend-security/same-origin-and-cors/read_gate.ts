export type Mode = "cors" | "no-cors" | "same-origin";
export type Credentials = "omit" | "same-origin" | "include";
export type Outcome = { result: "readable" | "opaque" | "rejected"; why: string };

export function gate(
  page: string,
  target: string,
  mode: Mode,
  credentials: Credentials,
  response: Record<string, string>,
): Outcome {
  if (page === target) return { result: "readable", why: "same origin" };
  if (mode === "same-origin") return { result: "rejected", why: "mode forbids cross-origin" };
  if (mode === "no-cors") return { result: "opaque", why: "sent, but body and headers hidden" };
  const allow = response["access-control-allow-origin"];
  if (allow === undefined) return { result: "rejected", why: "no Access-Control-Allow-Origin" };
  if (credentials === "include") {
    if (allow !== page) return { result: "rejected", why: "credentials need the exact origin" };
    if (response["access-control-allow-credentials"] !== "true") {
      return { result: "rejected", why: "credentials need Allow-Credentials: true" };
    }
    return { result: "readable", why: "exact origin and credentials allowed" };
  }
  if (allow === "*" || allow === page) return { result: "readable", why: "origin allowed" };
  return { result: "rejected", why: "response names another origin" };
}
