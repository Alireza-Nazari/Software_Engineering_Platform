// Run from the repository root:
//   node content/stages/5-backend/frontend-security/csrf-and-clickjacking/csrf_lab.ts
//
// A tiny "bank" with one cookie session. The client below is NOT a browser.
// It sends by hand the headers a browser would add to a cross-site form post,
// so the lab shows what the SERVER can see and decide.
import http from "node:http";
import { antiFramingHeaders, sameSiteRequest, type Headers } from "./guards.ts";

const SESSION = "sid=abc123";
const CSRF_TOKEN = "t0k3n-for-abc123";
let balance = 200;

const server = http.createServer((req, res) => {
  const h = req.headers as Headers;
  const path = req.url ?? "/";
  const loggedIn = h["cookie"] === SESSION;

  if (req.method === "GET" && path === "/account") {
    res.setHeader("Content-Type", "text/html");
    res.end("<button>Send $50</button>");
    return;
  }
  if (req.method === "GET" && path === "/account-protected") {
    res.setHeader("Content-Type", "text/html");
    for (const [k, v] of Object.entries(antiFramingHeaders())) res.setHeader(k, v);
    res.end("<button>Send $50</button>");
    return;
  }
  if (req.method === "POST" && loggedIn) {
    let allowed = false;
    if (path === "/send-cookie-only") allowed = true;
    if (path === "/send-fetch-metadata") allowed = sameSiteRequest(h);
    if (path === "/send-header-token") allowed = h["x-csrf-token"] === CSRF_TOKEN;
    if (allowed) balance -= 50;
    res.statusCode = allowed ? 200 : 403;
    res.end(allowed ? `sent, balance ${balance}` : "blocked");
    return;
  }
  res.statusCode = loggedIn ? 404 : 401;
  res.end("no");
});

function send(
  port: number,
  method: string,
  path: string,
  headers: Headers,
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve) => {
    const req = http.request({ port, method, path, headers: headers as http.OutgoingHttpHeaders }, (res) => {
      let body = "";
      res.on("data", (c) => (body += c));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }));
    });
    req.end();
  });
}

server.listen(0, "127.0.0.1", async () => {
  const port = (server.address() as { port: number }).port;

  // What a browser attaches to a form post that evil.example submits to the bank.
  // Cookie: the browser adds it by itself if SameSite allows it.
  // Origin and Sec-Fetch-Site: the browser adds them, and page script cannot change them.
  const forged = { cookie: SESSION, origin: "https://evil.example", "sec-fetch-site": "cross-site" };
  const genuine = {
    cookie: SESSION,
    origin: "https://bank.example",
    "sec-fetch-site": "same-origin",
    "x-csrf-token": CSRF_TOKEN,
  };
  const lookalike = { cookie: SESSION, origin: "https://bank.example.evil.test" };
  const noSignals = { cookie: SESSION };

  console.log("-- forged cross-site request --");
  for (const p of ["/send-cookie-only", "/send-fetch-metadata", "/send-header-token"]) {
    const r = await send(port, "POST", p, forged);
    console.log(p.padEnd(22), r.status, r.body);
  }
  console.log("-- genuine request from the bank's own page --");
  for (const p of ["/send-fetch-metadata", "/send-header-token"]) {
    const r = await send(port, "POST", p, genuine);
    console.log(p.padEnd(22), r.status, r.body);
  }
  console.log("-- edge cases for the Origin fallback --");
  console.log("lookalike origin      ", (await send(port, "POST", "/send-fetch-metadata", lookalike)).status);
  console.log("no origin, no metadata", (await send(port, "POST", "/send-fetch-metadata", noSignals)).status);

  console.log("-- framing headers --");
  for (const p of ["/account", "/account-protected"]) {
    const r = await send(port, "GET", p, {});
    console.log(
      p.padEnd(20),
      "CSP:",
      r.headers["content-security-policy"] ?? "(none)",
      "| XFO:",
      r.headers["x-frame-options"] ?? "(none)",
    );
  }
  server.close();
});
