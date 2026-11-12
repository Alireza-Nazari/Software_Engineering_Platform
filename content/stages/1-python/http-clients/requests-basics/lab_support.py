"""A small, local-only HTTP service for the Requests lesson.

Run clients from this directory. Each local_api() block starts a fresh server
on an available loopback port and closes it when the block finishes.
"""

import json
from collections.abc import Iterator
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread
from urllib.parse import parse_qs, urlsplit


class BookHandler(BaseHTTPRequestHandler):
    """Fixed teaching responses; this is not a production server."""

    def log_message(self, format: str, *args: object) -> None:
        pass  # Keep timestamps and temporary port numbers out of lesson output.

    def reply(
        self,
        status: int,
        payload: object,
        headers: dict[str, str] | None = None,
    ) -> None:
        body = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        for name, value in (headers or {}).items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        target = urlsplit(self.path)
        if target.path == "/books/7":
            self.reply(200, {"id": 7, "title": "Small Systems", "available": True})
        elif target.path == "/search":
            query = parse_qs(target.query).get("q", [""])[0]
            self.reply(200, {"query": query, "accept": self.headers.get("Accept")})
        elif target.path == "/empty":
            self.send_response(204)
            self.end_headers()
        elif target.path == "/broken":
            body = b"Maintenance page"
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        elif target.path == "/redirect":
            self.reply(302, {"message": "moved"}, {"Location": "/books/7"})
        elif target.path == "/unavailable":
            self.reply(503, {"error": "temporarily unavailable"})
        else:
            self.reply(404, {"error": "book not found"})

    def do_POST(self) -> None:
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length)
        if self.path == "/redirect":
            self.reply(302, {"message": "moved"}, {"Location": "/books/7"})
            return
        if self.path != "/books":
            self.reply(404, {"error": "route not found"})
            return
        media_type = self.headers.get("Content-Type", "").split(";", 1)[0].lower()
        if media_type != "application/json":
            self.reply(415, {"error": "send application/json"})
            return
        try:
            payload = json.loads(body)
        except (ValueError, UnicodeDecodeError):
            self.reply(400, {"error": "invalid JSON"})
            return
        if not isinstance(payload, dict) or not isinstance(payload.get("title"), str):
            self.reply(400, {"error": "title must be a string"})
            return
        self.reply(201, {"id": 8, "title": payload["title"]}, {"Location": "/books/8"})


@contextmanager
def local_api(port: int = 0) -> Iterator[str]:
    """Yield the server's base URL; clean up even when client code raises.

    The default port 0 asks the operating system for a free port.
    """
    with HTTPServer(("127.0.0.1", port), BookHandler) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}"
        finally:
            server.shutdown()
            worker.join()
