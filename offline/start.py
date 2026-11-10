#!/usr/bin/env python3
"""Start SE Academy from the offline zip.

Serves the `site/` folder next to this file on http://localhost:<port>/ and opens the
browser. Needs only Python 3.8+ (standard library). Stop with Ctrl+C.

    python3 start.py              # preferred port 47321, or the next free one
    python3 start.py --port 8080  # a specific port
    python3 start.py --no-browser

Your progress is stored by the browser per address (http://localhost:PORT). Keep using the
same port to keep your data; the launcher always tries 47321 first for that reason.
"""
from __future__ import annotations

import argparse
import functools
import http.server
import mimetypes
import socket
import sys
import threading
import webbrowser
from pathlib import Path

PREFERRED_PORT = 47321
HERE = Path(__file__).resolve().parent
SITE = HERE / "site"

# Types some Python versions or OS registries get wrong; WebAssembly must be application/wasm.
TYPES = {
    ".wasm": "application/wasm",
    ".mjs": "text/javascript",
    ".js": "text/javascript",
    ".json": "application/json",
    ".webmanifest": "application/manifest+json",
    ".svg": "image/svg+xml",
    ".css": "text/css",
    ".html": "text/html",
    ".pagefind": "application/octet-stream",
    ".pf_meta": "application/octet-stream",
    ".pf_index": "application/octet-stream",
    ".pf_fragment": "application/octet-stream",
    ".zip": "application/zip",
}
for ext, mime in TYPES.items():
    mimetypes.add_type(mime, ext)


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}

    def end_headers(self) -> None:
        # Always revalidate so a newer zip is picked up; the service worker does the caching.
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_error(self, code, message=None, explain=None):  # noqa: ANN001
        # Serve the site's own 404 page for unknown paths.
        page = SITE / "404.html"
        if code == 404 and page.is_file():
            body = page.read_bytes()
            self.send_response(404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)
            return
        super().send_error(code, message, explain)

    def log_message(self, format, *args):  # noqa: A002, ANN001
        pass  # quiet: one line per request is noise for learners


def port_is_free(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        try:
            s.bind(("127.0.0.1", port))
            return True
        except OSError:
            return False


def pick_port(requested: int | None) -> int:
    if requested:
        if not port_is_free(requested):
            sys.exit(f"Port {requested} is in use. Choose another with --port.")
        return requested
    for port in range(PREFERRED_PORT, PREFERRED_PORT + 20):
        if port_is_free(port):
            return port
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def main() -> None:
    parser = argparse.ArgumentParser(description="Serve SE Academy locally.")
    parser.add_argument("--port", type=int, default=None, help=f"port (default {PREFERRED_PORT} or the next free one)")
    parser.add_argument("--no-browser", action="store_true", help="do not open a browser window")
    args = parser.parse_args()

    if not (SITE / "index.html").is_file():
        sys.exit(f"Cannot find {SITE / 'index.html'}. Run this script from the unzipped se-academy folder.")

    port = pick_port(args.port)
    handler = functools.partial(Handler, directory=str(SITE))
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
    url = f"http://localhost:{port}/"
    print(f"SE Academy is running at {url}", flush=True)
    if port != PREFERRED_PORT:
        print(f"Note: port {PREFERRED_PORT} was busy. Progress saved at another port stays with that port.")
    print("Press Ctrl+C to stop.", flush=True)
    if not args.no_browser:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
