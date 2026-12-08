"""A small local HTTP exercise for CPython 3.13; not a production server."""

from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlsplit


class GreetingHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    timeout = 3

    def do_GET(self) -> None:
        self.respond(include_body=True)

    def do_HEAD(self) -> None:
        self.respond(include_body=False)

    def respond(self, *, include_body: bool) -> None:
        path = urlsplit(self.path).path
        if path == "/hello":
            body = "café\n".encode("utf-8")
        elif path == "/health":
            body = b"ok\n"
        else:
            self.send_error(404, "Not Found")
            return

        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if include_body:
            self.wfile.write(body)


def main() -> None:
    with HTTPServer(("127.0.0.1", 8001), GreetingHandler) as server:
        print("Listening on http://127.0.0.1:8001", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
