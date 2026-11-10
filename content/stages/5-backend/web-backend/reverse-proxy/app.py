"""Loopback-only observation server for the reverse-proxy lesson, Python 3.13."""

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit


class Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        status = 200 if urlsplit(self.path).path == "/api/hello" else 404
        body = {
            "path": self.path,
            "host": self.headers.get("Host", "missing"),
            "proto": self.headers.get("X-Forwarded-Proto", "missing"),
            "client": self.headers.get("X-Forwarded-For", "missing"),
        }
        data = (json.dumps(body, sort_keys=True) + "\n").encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, format: str, *args: object) -> None:
        pass


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 18000), Handler) as server:
        print("app listening on http://127.0.0.1:18000", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
