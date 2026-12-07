"""A loopback-only HTTP fixture for the curl/wget lesson; Python 3.13.

Run with: python3 http_lab.py
Stop with Ctrl-C. This fixture never serves files from the filesystem.
Only /artifact.txt honors a single explicit-start byte range, for GET requests.
The /truncated endpoint deliberately closes before its advertised body is complete.
It is a teaching fixture, not a general-purpose HTTP server.
"""

from http.server import BaseHTTPRequestHandler, HTTPServer
import re
from urllib.parse import parse_qs, urlsplit


ARTIFACT = b"alpha\nbeta\ngamma\n"


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args: object) -> None:
        pass

    def reply(
        self, status: int, body: bytes, headers: dict[str, str] | None = None,
        *, truncate_after: int | None = None,
    ) -> None:
        # Omit Date and Server so learners can compare exact response headers.
        self.send_response_only(status)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        for key, value in (headers or {}).items():
            self.send_header(key, value)
        self.send_header("Connection", "close")
        self.end_headers()
        self.close_connection = True
        if self.command != "HEAD":
            self.wfile.write(body[:truncate_after])

    def handle_request(self) -> None:
        self.connection.settimeout(5)
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self.reply(400, b"invalid length\n")
            return
        if not 0 <= length <= 1_048_576:
            self.reply(413, b"body too large\n")
            return
        body = self.rfile.read(length)
        url = urlsplit(self.path)
        path = url.path
        if path == "/inspect":
            report = (
                f"method={self.command}\n"
                f"path={self.path}\n"
                f"content-type={self.headers.get('Content-Type', '(absent)')}\n"
                f"body={body.decode('utf-8', errors='replace')!r}\n"
            )
            if parse_qs(url.query).get("headers") == ["1"]:
                for name in ("X-Request-Id", "User-Agent", "Accept"):
                    report += f"{name.lower()}={self.headers.get(name, '(absent)')}\n"
            self.reply(200, report.encode())
        elif self.command not in {"GET", "HEAD"}:
            self.reply(405, b"method not allowed\n", {"Allow": "GET, HEAD"})
        elif path == "/hello":
            self.reply(200, b"hello from the lab\n", {"X-Lab": "curl-wget"})
        elif path == "/jump":
            self.reply(302, b"", {"Location": "/hello"})
        elif path == "/truncated":
            self.reply(200, ARTIFACT, truncate_after=6)
        elif path == "/artifact.txt":
            requested = self.headers.get("Range") if self.command == "GET" else None
            if requested is None:
                self.reply(200, ARTIFACT, {"Accept-Ranges": "bytes"})
                return
            match = re.fullmatch(r"bytes=(\d+)-(\d*)", requested)
            start = int(match[1]) if match else len(ARTIFACT)
            end = int(match[2]) if match and match[2] else len(ARTIFACT) - 1
            if start >= len(ARTIFACT) or end < start:
                self.reply(416, b"", {"Content-Range": f"bytes */{len(ARTIFACT)}"})
                return
            end = min(end, len(ARTIFACT) - 1)
            self.reply(206, ARTIFACT[start : end + 1], {
                "Accept-Ranges": "bytes",
                "Content-Range": f"bytes {start}-{end}/{len(ARTIFACT)}",
            })
        else:
            self.reply(404, b"not found\n")

    do_GET = handle_request
    do_HEAD = handle_request
    do_POST = handle_request
    do_PUT = handle_request
    do_PATCH = handle_request
    do_DELETE = handle_request


if __name__ == "__main__":
    with HTTPServer(("127.0.0.1", 8765), Handler) as server:
        print("Lab listening at http://127.0.0.1:8765; stop with Ctrl-C", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
