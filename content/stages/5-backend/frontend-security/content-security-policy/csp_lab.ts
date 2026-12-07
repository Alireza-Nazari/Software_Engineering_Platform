// Run from the repository root:
//   node content/stages/5-backend/frontend-security/content-security-policy/csp_lab.ts
import http from "node:http";
import { randomBytes } from "node:crypto";
import { checkScript, cspHash, sriMatches, sriValue } from "./csp.ts";

const appJs = 'console.log("app v1");\n';

const server = http.createServer((req, res) => {
  if (req.url === "/app.js") {
    res.setHeader("Content-Type", "text/javascript");
    res.end(appJs);
    return;
  }
  // A new nonce for every response. A reused nonce is a nonce an attacker can learn.
  const nonce = randomBytes(16).toString("base64");
  res.setHeader(
    "Content-Security-Policy",
    `default-src 'self'; script-src 'nonce-${nonce}'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`,
  );
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(`<!doctype html><script nonce="${nonce}">console.log("hello")</script>`);
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address() as { port: number };
const origin = `http://127.0.0.1:${port}`;

console.log("-- header and nonce, two requests --");
const seen: string[] = [];
for (let i = 1; i <= 2; i++) {
  const res = await fetch(origin + "/");
  const header = res.headers.get("content-security-policy") ?? "";
  const body = await res.text();
  const headerNonce = header.match(/'nonce-([^']+)'/)?.[1];
  const tagNonce = body.match(/nonce="([^"]+)"/)?.[1];
  seen.push(headerNonce ?? "");
  console.log(`request ${i}: header nonce equals tag nonce: ${headerNonce === tagNonce}`);
  if (i === 1) console.log(header.replace(/nonce-[^']+/, "nonce-<random>"));
}
console.log("two requests, same nonce:", seen[0] === seen[1]);

console.log("-- would the browser run it? (teaching model) --");
const nonce = "R4nd0m";
const policy = `default-src 'self'; script-src 'self' https://cdn.example.test 'nonce-${nonce}'; object-src 'none'`;
const cases: [string, Parameters<typeof checkScript>[1]][] = [
  ["own file /app.js", { src: "/app.js" }],
  ["CDN file on the list", { src: "https://cdn.example.test/lib.js" }],
  ["attacker file", { src: "https://evil.example.test/x.js" }],
  ["inline, correct nonce", { inlineBody: "init()", nonce }],
  ["inline, no nonce (injected)", { inlineBody: "steal()" }],
  ["inline, guessed nonce", { inlineBody: "steal()", nonce: "guess" }],
];
for (const [label, script] of cases) {
  const d = checkScript(policy, script, origin);
  console.log(`${d.allowed ? "run    " : "BLOCKED"} ${label.padEnd(30)} ${d.reason}`);
}

console.log("-- hash for an inline script --");
const body = 'console.log("hello")';
console.log(cspHash(body));
const hashPolicy = `script-src ${cspHash(body)}`;
console.log("same text:   ", checkScript(hashPolicy, { inlineBody: body }, origin).allowed);
console.log("one char off:", checkScript(hashPolicy, { inlineBody: body + " " }, origin).allowed);

console.log("-- Subresource Integrity --");
const integrity = sriValue(appJs);
console.log(`<script src="https://cdn.example.test/app.js" integrity="${integrity}" crossorigin="anonymous"></script>`);
console.log("original file matches:", sriMatches(appJs, integrity));
console.log("tampered file matches:", sriMatches(appJs + 'fetch("https://evil.example.test");\n', integrity));
server.close();
