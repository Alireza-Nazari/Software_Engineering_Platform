"""Local-only integration demo: two GET attempts and a reused connection."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from typing import ClassVar

from requests import Session
from requests.adapters import HTTPAdapter
from urllib3.util import Retry


class CatalogHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    attempts: ClassVar[int] = 0  # Shared on purpose: counters for the whole demo run.
    client_ports: ClassVar[set[int]] = set()

    def do_GET(self) -> None:
        CatalogHandler.attempts += 1
        CatalogHandler.client_ports.add(self.client_address[1])
        authorized = self.headers.get("Authorization") == "Bearer demo-token"
        status = 401 if not authorized else (503 if self.attempts == 1 else 200)
        body = b'{"items": ["pencil"]}' if status == 200 else b"try later"
        self.send_response(status)
        self.send_header("Content-Length", str(len(body)))
        if status == 503:
            self.send_header("Retry-After", "0")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format: str, *args: object) -> None:
        pass  # Suppress timestamps and the OS-selected port in the demo output.


def main() -> None:
    CatalogHandler.attempts = 0
    CatalogHandler.client_ports = set()
    server = ThreadingHTTPServer(("127.0.0.1", 0), CatalogHandler)
    worker = Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        policy = Retry(
            total=2, status=2, connect=0, read=0, other=0, redirect=0,
            allowed_methods=frozenset({"GET"}),
            status_forcelist=(429, 502, 503, 504),
            backoff_factor=0.5, backoff_jitter=0.0,
            respect_retry_after_header=True, raise_on_status=False,
        )
        with Session() as session:
            session.trust_env = False
            session.headers.update({"Authorization": "Bearer demo-token"})
            session.mount("http://", HTTPAdapter(max_retries=policy))
            response = session.get(
                f"http://127.0.0.1:{server.server_port}/items",
                timeout=(1.0, 2.0), allow_redirects=False,
            )
            response.raise_for_status()
            print("status:", response.status_code)
            print("body:", response.text)
            print("attempts:", CatalogHandler.attempts)
            print("connections:", len(CatalogHandler.client_ports))
    finally:
        server.shutdown()
        worker.join()
        server.server_close()


if __name__ == "__main__":
    main()
