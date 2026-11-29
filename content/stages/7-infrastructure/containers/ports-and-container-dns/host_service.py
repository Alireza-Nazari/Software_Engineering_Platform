"""A file-free HTTP service for the container-to-host laboratory."""

import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class HostHandler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        body = b"hello from the host\n"
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def main() -> None:
    bind = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("HOST_SERVICE_BIND", "127.0.0.1")
    with ThreadingHTTPServer((bind, 9000), HostHandler) as server:
        print(f"Host service listening on {bind}:9000; stop with Ctrl-C.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
