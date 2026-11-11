"""Local CORS demonstration for CPython 3.13; run with python3 -B cors_lab.py.

This teaches HTTP headers, not production authentication or a production server.
All data is public and fixed. No requests change persistent state.
"""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

ALLOWED_ORIGINS = frozenset({"http://127.0.0.1:8000"})
ALLOWED_METHODS = frozenset({"GET", "POST"})
ALLOWED_HEADERS = frozenset({"content-type"})

PAGE = b"""<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CORS laboratory</title>
<h1>CORS laboratory</h1>
<p>Open the browser Network panel, then choose a request.</p>
<button id="get">Allowed GET</button>
<button id="blocked">GET without permission</button>
<button id="post">JSON POST</button>
<button id="reject">POST with forbidden header</button>
<button id="public">Public wildcard GET</button>
<button id="credentials">Wildcard with credentials include</button>
<button id="error">Readable HTTP error</button>
<pre id="result" aria-live="polite">Ready</pre>
<script>
const result = document.querySelector("#result");
async function request(path, options = {}) {
  result.textContent = "Waiting";
  try {
    const response = await fetch("http://127.0.0.1:8001" + path, {
      credentials: "omit", ...options
    });
    const body = await response.text();
    const requestId = response.headers.get("X-Request-Id");
    result.textContent = `${response.status} ${body} request-id=${requestId}`;
  } catch {
    result.textContent = "Fetch rejected; inspect Network and server logs.";
  }
}
document.querySelector("#get").onclick = () => request("/data");
document.querySelector("#blocked").onclick = () => request("/blocked");
document.querySelector("#post").onclick = () => request("/data", {
  method: "POST", headers: {"Content-Type": "application/json"}, body: "{}"
});
document.querySelector("#reject").onclick = () => request("/data", {
  method: "POST", headers: {"Content-Type": "application/json", "X-Admin": "yes"},
  body: "{}"
});
document.querySelector("#public").onclick = () => request("/public");
document.querySelector("#credentials").onclick = () => request("/public", {
  credentials: "include"
});
document.querySelector("#error").onclick = () => request("/error");
</script>
</html>"""


def cors_headers(origin: str | None) -> dict[str, str]:
    """Make a fresh response mapping, including variation for denied origins."""
    headers = {"Vary": "Origin"}
    if origin in ALLOWED_ORIGINS:
        headers["Access-Control-Allow-Origin"] = str(origin)
        headers["Access-Control-Expose-Headers"] = "X-Request-Id"
    return headers


def preflight(origin: str | None, method: str, requested: str) -> tuple[int, dict[str, str]]:
    """Validate this demo's one CORS policy; HTTP header names ignore case.

    A denied preflight carries no permission headers at all, only Vary.
    Expose-Headers is not sent here: it matters only on actual responses.
    """
    names = {name.strip().lower() for name in requested.split(",") if name.strip()}
    if origin not in ALLOWED_ORIGINS or method not in ALLOWED_METHODS or not names <= ALLOWED_HEADERS:
        return 403, {"Vary": "Origin"}
    return 204, {
        "Vary": "Origin",
        "Access-Control-Allow-Origin": str(origin),
        "Access-Control-Allow-Methods": "GET, POST",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "0",
    }


class Handler(BaseHTTPRequestHandler):
    server: ThreadingHTTPServer

    def respond(self, status: int, body: bytes, headers: dict[str, str]) -> None:
        self.send_response(status)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for name, value in headers.items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        status, headers = preflight(
            self.headers.get("Origin"),
            self.headers.get("Access-Control-Request-Method", ""),
            self.headers.get("Access-Control-Request-Headers", ""),
        )
        self.respond(status, b"", headers)

    def do_GET(self) -> None:
        if self.server.server_port == 8000:
            self.respond(200, PAGE, {"Content-Type": "text/html; charset=utf-8"})
            return
        headers = cors_headers(self.headers.get("Origin"))
        if self.path == "/blocked":
            headers = {"Vary": "Origin"}  # Deliberate response-sharing failure.
        elif self.path == "/public":
            headers = {"Access-Control-Allow-Origin": "*"}
        headers.update({"Content-Type": "application/json", "X-Request-Id": "demo-001"})
        status, body = 200, b'{"message":"hello"}'
        if self.path == "/error":
            status, body = 403, b'{"error":"demo denial"}'
        elif self.path not in {"/data", "/blocked", "/public"}:
            status, body = 404, b'{"error":"not found"}'
        self.respond(status, body, headers)

    def do_POST(self) -> None:
        self.rfile.read(int(self.headers.get("Content-Length", "0")))
        headers = cors_headers(self.headers.get("Origin"))
        headers.update({"Content-Type": "application/json", "X-Request-Id": "demo-001"})
        if self.path == "/data":
            self.respond(200, b'{"message":"posted"}', headers)
        else:
            self.respond(404, b'{"error":"not found"}', headers)

    def log_message(self, format: str, *args: object) -> None:
        # Keep timestamps and source ports out of the teaching output.
        # Normal access lines are ("GET /x HTTP/1.1", "200", "-"); error lines
        # such as an unsupported method pass (code, message) instead.
        if len(args) > 1 and isinstance(args[1], str) and args[1].isdigit():
            print(f"{self.command} {self.path} -> {args[1]}", flush=True)
        else:
            print(f"{self.command} {self.path} -> {format % args}", flush=True)


def main() -> None:
    with ThreadingHTTPServer(("127.0.0.1", 8000), Handler) as page_server:
        with ThreadingHTTPServer(("127.0.0.1", 8001), Handler) as api_server:
            worker = Thread(target=page_server.serve_forever, daemon=True)
            worker.start()
            print("Open http://127.0.0.1:8000", flush=True)
            print("API: http://127.0.0.1:8001", flush=True)
            try:
                api_server.serve_forever()
            except KeyboardInterrupt:
                pass
            finally:
                page_server.shutdown()
                worker.join()


if __name__ == "__main__":
    main()
