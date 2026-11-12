"""Local-only HTTP lab for CPython 3.13; no third-party packages required."""
from __future__ import annotations

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Condition
from time import monotonic
from urllib.parse import parse_qs, urlsplit


class Feed:
    def __init__(self) -> None:
        self.changed = Condition()
        self.rows = [(1, "paid"), (2, "packed"), (3, "shipped")]

    def publish(self) -> int:
        with self.changed:
            event_id = self.rows[-1][0] + 1
            self.rows.append((event_id, "delivered"))
            self.changed.notify_all()
            return event_id

    def read(self, after: int, wait: float) -> list[tuple[int, str]]:
        with self.changed:
            if not 0 <= after <= self.rows[-1][0]:
                raise ValueError("cursor outside this server's history; reload the page")
            # The condition releases the lock while waiting, then reacquires it.
            self.changed.wait_for(lambda: self.rows[-1][0] > after, timeout=wait)
            return [(event_id, status) for event_id, status in self.rows if event_id > after]


def frame(event_id: int, status: str) -> bytes:
    payload = json.dumps({"status": status}, separators=(",", ":"))
    return f"id: {event_id}\nevent: status\ndata: {payload}\n\n".encode("utf-8")


PAGE = b'''<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Order status feed</title>
<h1>Order status feed</h1>
<p><a href="/?mode=sse">SSE</a> | <a href="/?mode=poll">Long polling</a></p>
<button id="publish">Publish delivered</button><button id="stop">Stop</button>
<p id="connection" role="status">Connecting</p><pre id="events"></pre>
<script>
const output = document.querySelector('#events');
const connection = document.querySelector('#connection');
const aborter = new AbortController();
let source = null;
let cursor = 0;
let stopped = false;
function show(id, status) {
  if (id <= cursor) return;
  output.textContent += `${id}: ${status}\n`;
  cursor = id;
}
function stop() {
  stopped = true;
  if (source) source.close();
  aborter.abort();
  connection.textContent = 'Stopped';
}
async function poll() {
  let failures = 0;
  while (!stopped) {
    try {
      const response = await fetch(`/poll?after=${cursor}`, {signal: aborter.signal});
      if (response.status === 400) { stop(); connection.textContent = 'Reload to reset'; return; }
      if (!response.ok) throw new Error('Poll failed');
      for (const [id, status] of await response.json()) show(id, status);
      failures = 0;
      connection.textContent = 'Long polling';
    } catch (error) {
      if (stopped) return;
      connection.textContent = 'Retrying';
      const cap = Math.min(10000, 500 * 2 ** Math.min(failures++, 5));
      await new Promise(resolve => setTimeout(resolve, cap / 2 + Math.random() * cap / 2));
    }
  }
}
if (new URLSearchParams(location.search).get('mode') === 'poll') {
  poll();
} else {
  source = new EventSource('/events');
  source.addEventListener('status', event => show(Number(event.lastEventId), JSON.parse(event.data).status));
  source.onopen = () => { connection.textContent = 'SSE connected'; };
  source.onerror = () => { connection.textContent = source.readyState === 2 ? 'Stopped; reload to reset' : 'Reconnecting'; };
}
document.querySelector('#stop').onclick = stop;
document.querySelector('#publish').onclick = async () => {
  try {
    const response = await fetch('/publish', {method: 'POST'});
    if (!response.ok) throw new Error('Publish failed');
  } catch (error) { connection.textContent = 'Publish failed'; }
};
window.addEventListener('pagehide', stop);
</script></html>'''


def make_server(port: int = 8847, feed: Feed | None = None) -> ThreadingHTTPServer:
    history = feed if feed is not None else Feed()

    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, format: str, *args: object) -> None:
            pass

        def reply(self, status: int, content_type: str, body: bytes) -> None:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("Connection", "close")
            self.end_headers()
            self.close_connection = True
            self.wfile.write(body)

        def do_POST(self) -> None:
            # This button publishes fixed demo data only; there is no user input or auth.
            if self.path != "/publish":
                self.reply(404, "text/plain", b"not found\n")
                return
            self.reply(200, "text/plain", f"{history.publish()}\n".encode())

        def do_GET(self) -> None:
            self.connection.settimeout(5)
            url = urlsplit(self.path)
            if url.path == "/":
                self.reply(200, "text/html; charset=utf-8", PAGE)
                return
            if url.path not in ("/poll", "/events"):
                self.reply(404, "text/plain", b"not found\n")
                return
            query_cursor = parse_qs(url.query).get("after", ["0"])[0]
            raw = self.headers.get("Last-Event-ID", query_cursor) if url.path == "/events" else query_cursor
            try:
                if not raw.isascii() or not raw.isdecimal() or len(raw) > 10:
                    raise ValueError("cursor must contain 1 to 10 ASCII digits")
                cursor = int(raw)
                history.read(cursor, 0)
            except ValueError as error:
                self.reply(400, "text/plain", f"{error}\n".encode())
                return
            try:
                if url.path == "/poll":
                    rows = history.read(cursor, 2)
                    self.reply(200, "application/json", json.dumps(rows).encode() + b"\n")
                    return
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream")
                self.send_header("Cache-Control", "no-cache")
                self.send_header("X-Accel-Buffering", "no")
                self.send_header("Connection", "close")
                self.end_headers()
                self.close_connection = True  # EOF delimits this demo's HTTP/1.1 body.
                self.wfile.write(b"retry: 1000\n\n")
                self.wfile.flush()
                deadline = monotonic() + 2  # Deliberately rotate to demonstrate reconnects.
                while monotonic() < deadline:
                    rows = history.read(cursor, min(0.5, max(0, deadline - monotonic())))
                    for event_id, status in rows:
                        self.wfile.write(frame(event_id, status))
                        cursor = event_id
                    if not rows:
                        self.wfile.write(b": heartbeat\n\n")
                    self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, TimeoutError):
                return

    return ThreadingHTTPServer(("127.0.0.1", port), Handler)


if __name__ == "__main__":
    with make_server() as server:
        print("Open http://127.0.0.1:8847/ (Ctrl-C to stop)", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
