// Run from the repository root:
//   node content/stages/5-backend/frontend-security/xss/xss_lab.ts
import http from "node:http";
import { escapeHtml, payloadIsLive } from "./escape.ts";

const comments: string[] = [];
const log: string[] = [];

function page(body: string): string {
  return `<!doctype html><html><body>${body}</body></html>`;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://lab.test");
  log.push(`${req.method} ${req.url}`);
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    const q = url.searchParams.get("q") ?? "";
    if (url.pathname === "/search") {
      // Reflected, vulnerable: the query goes straight into the page.
      res.end(page(`<p>Results for ${q}</p>`));
    } else if (url.pathname === "/search-safe") {
      res.end(page(`<p>Results for ${escapeHtml(q)}</p>`));
    } else if (url.pathname === "/comments" && req.method === "POST") {
      comments.push(body);
      res.end("saved");
    } else if (url.pathname === "/comments") {
      // Stored, vulnerable: every visitor gets what an earlier visitor saved.
      res.end(page(comments.map((c) => `<li>${c}</li>`).join("")));
    } else if (url.pathname === "/comments-safe") {
      res.end(page(comments.map((c) => `<li>${escapeHtml(c)}</li>`).join("")));
    } else if (url.pathname === "/greeting") {
      // DOM-based: the server sends fixed HTML. The bug is in this script.
      // The browser percent-encodes < and > in location.hash, so the bug needs the
      // decodeURIComponent step: that call turns the text back into markup.
      res.end(
        page(
          `<div id="out"></div><script>document.getElementById("out").innerHTML = decodeURIComponent(location.hash.slice(1));</script>`,
        ),
      );
    } else {
      res.statusCode = 404;
      res.end("not found");
    }
  });
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address() as { port: number };
const base = `http://127.0.0.1:${port}`;
const get = async (path: string) => (await fetch(base + path)).text();

const payload = "<img src=x onerror=alert(1)>";

console.log("-- reflected --");
for (const route of ["/search", "/search-safe"]) {
  const html = await get(`${route}?q=${encodeURIComponent(payload)}`);
  console.log(route, "live:", payloadIsLive(html, payload));
  console.log("  ", html.match(/<p>.*<\/p>/)?.[0]);
}

console.log("-- stored --");
await fetch(`${base}/comments`, { method: "POST", body: payload });
await fetch(`${base}/comments`, { method: "POST", body: "nice post" });
for (const route of ["/comments", "/comments-safe"]) {
  const html = await get(route);
  console.log(route, "live:", payloadIsLive(html, payload));
  console.log("  ", html.match(/<li>.*<\/li>/)?.[0]);
}

console.log("-- DOM-based --");
const html = await get(`/greeting#${payload}`);
console.log("page contains payload:", payloadIsLive(html, payload));
const hash = new URL(`http://lab.test/greeting#${payload}`).hash;
console.log("location.hash is:", hash);
console.log("after decodeURIComponent:", decodeURIComponent(hash.slice(1)));
console.log("server saw:", log[log.length - 1]);

console.log("-- escaping is per context --");
console.log("text:          ", `<p>${escapeHtml(payload)}</p>`);
console.log("quoted attr:   ", `<input value="${escapeHtml('" onmouseover="alert(1)')}">`);
console.log("unquoted attr: ", `<input value=${escapeHtml("x onmouseover=alert(1)")}>`);
console.log("href:          ", `<a href="${escapeHtml("javascript:alert(1)")}">go</a>`);

server.close();
