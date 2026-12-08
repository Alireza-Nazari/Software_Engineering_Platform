"""A tiny, loopback-only HTTP/1.1 peer for this lesson's client experiments."""

from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass, field
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Lock, Thread
from urllib.parse import urlsplit


@dataclass
class Observation:
    base_url: str = ""
    connections: int = 0
    requests: list[tuple[str, str]] = field(default_factory=list)
    # Each entry: the request line, then every header as received, in order.
    raw: list[list[str]] = field(default_factory=list)
    lock: Lock = field(default_factory=Lock, repr=False)


@contextmanager
def peer() -> Iterator[Observation]:
    """Start a finite test peer, observe requests, then close it on every exit."""
    observed = Observation()

    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def setup(self) -> None:
            super().setup()
            self.connection.settimeout(3.0)
            with observed.lock:
                observed.connections += 1

        def log_message(self, format: str, *args: object) -> None:
            pass  # Avoid timestamps and ephemeral ports in the output.

        def do_GET(self) -> None:
            with observed.lock:
                observed.requests.append(
                    (self.requestline, self.headers.get("Connection", "absent"))
                )
                observed.raw.append(
                    [self.requestline]
                    + [f"{name}: {value}" for name, value in self.headers.items()]
                )
            path = urlsplit(self.path).path
            status = 200
            if path == "/status":
                body = b"ready\n"
            elif path == "/blob":
                body = b"abcdefghij"
            elif path == "/short":
                body = b"ready\n"
            else:
                status, body = 404, b"missing\n"
            self.send_response(status)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            # /short deliberately violates framing to expose a body-read failure.
            length = 10 if path == "/short" else len(body)
            self.send_header("Content-Length", str(length))
            if path == "/short":
                self.send_header("Connection", "close")
                self.close_connection = True
            self.end_headers()
            self.wfile.write(body)

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    observed.base_url = f"http://127.0.0.1:{server.server_port}"
    worker = Thread(target=server.serve_forever, kwargs={"poll_interval": 0.02})
    worker.start()
    try:
        yield observed
    finally:
        server.shutdown()
        server.server_close()
        worker.join()
