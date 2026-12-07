// Run from the repository root:
//   node content/stages/5-backend/frontend-security/same-origin-and-cors/sop_lab.ts
import http from "node:http";
import { gate } from "./read_gate.ts";

const PAGE = "http://127.0.0.1:8000";
const API = "http://127.0.0.1:8001";

console.log("-- origins (WHATWG URL parser) --");
const base = "https://app.example.test/account";
for (const other of [
  "https://app.example.test:443/help",
  "http://app.example.test/account",
  "https://api.example.test/account",
  "https://app.example.test:8443/account",
]) {
  console.log(new URL(other).origin === new URL(base).origin, other);
}

let transfers = 0;
const log = [];
const server = http.createServer((req, res) => {
  const origin = req.headers.origin;
  const headers = { "Content-Type": "application/json" };
  if (req.url === "/data" && origin === PAGE) headers["Access-Control-Allow-Origin"] = PAGE;
  if (req.url === "/public") headers["Access-Control-Allow-Origin"] = "*";
  if (req.url === "/transfer") transfers += 1;
  log.push(`${req.method} ${req.url} -> 200`);
  res.writeHead(200, headers);
  res.end(JSON.stringify({ route: req.url }));
});
await new Promise((resolve) => server.listen(8001, "127.0.0.1", resolve));

function call(method, path, extra = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      `${API}${path}`,
      { method, headers: { Origin: PAGE, ...extra } },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => resolve({ headers: res.headers, body }));
      },
    );
    req.on("error", reject);
    req.end(method === "POST" ? "amount=10" : undefined);
  });
}

console.log("-- what a non-browser client and a browser page would each get --");
const cases = [
  ["GET", "/data", "cors"],
  ["GET", "/blocked", "cors"],
  ["GET", "/blocked", "no-cors"],
  ["GET", "/public", "cors"],
  ["POST", "/transfer", "cors"],
];
for (const [method, path, mode] of cases) {
  const extra = method === "POST" ? { "Content-Type": "text/plain" } : {};
  const { headers, body } = await call(method, path, extra);
  const verdict = gate(PAGE, API, mode, "omit", headers);
  console.log(`${method} ${path} [${mode}]  Node read ${body}  |  page: ${verdict.result} (${verdict.why})`);
}

console.log("-- what the server saw --");
for (const line of log) console.log(line);
console.log(`transfers executed: ${transfers}`);
server.close();
