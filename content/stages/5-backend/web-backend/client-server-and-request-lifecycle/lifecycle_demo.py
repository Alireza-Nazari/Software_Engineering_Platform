"""Run a local HTTP/1.1 exchange with Python 3.13; no internet needed."""

from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread


def lookup(path: str) -> tuple[int, bytes]:
    if path == "/books/7":
        return 200, b"Python Patterns\n"
    return 404, b"Not found\n"


class BookHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_GET(self) -> None:
        status, body = lookup(self.path)
        self.send_response(status)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Connection", "close")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format: str, *args: object) -> None:
        # Suppress timestamps and addresses so the demonstration is repeatable.
        return


def main() -> None:
    # Port 0 asks the OS to choose an available local port.
    with HTTPServer(("127.0.0.1", 0), BookHandler) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            for path in ("/books/7", "/missing"):
                client = HTTPConnection("127.0.0.1", server.server_port, timeout=3)
                try:
                    client.request("GET", path)
                    response = client.getresponse()
                    body = response.read()
                    print(f"GET {path} -> {response.status}")
                    print("Content-Length:", response.getheader("Content-Length"))
                    print(body.decode("utf-8"), end="")
                finally:
                    client.close()
        finally:
            server.shutdown()
            worker.join()


if __name__ == "__main__":
    main()
