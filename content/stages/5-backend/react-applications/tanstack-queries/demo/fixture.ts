import type { Issue, Transport } from "./api.ts";

// A local teaching fixture, not a server or an HTTP cache.
const issues: Issue[] = [
  { id: 1, title: "Fix login", status: "open" },
  { id: 2, title: "Write docs", status: "closed" },
];
export const fixture = { fail: false, calls: 0 };

export const demoTransport: Transport = async (url, init) => {
  fixture.calls += 1;
  const signal = init.signal;
  await new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const abort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, 300);
    signal?.addEventListener("abort", abort, { once: true });
  });
  if (fixture.fail) return Response.json({ message: "Unavailable" }, { status: 503 });
  const request = new URL(url, "http://fixture.invalid");
  const rows = request.pathname.includes("/8/") ? [] : issues;
  return Response.json(rows.filter((issue) => issue.status === request.searchParams.get("status")));
};
