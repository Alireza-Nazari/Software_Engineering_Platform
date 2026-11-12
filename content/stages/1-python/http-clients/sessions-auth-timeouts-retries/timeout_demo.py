"""Make real timeouts fire against a loopback server that answers too slowly."""

import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

import httpx
import requests


class SlowHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_GET(self) -> None:
        time.sleep(0.6)  # Longer than the 0.2 s read limits used below.
        body = b"late"
        self.send_response(200)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        try:
            self.wfile.write(body)
        except OSError:
            pass  # The client already gave up and closed the socket.
        self.close_connection = True  # Do not wait for a next request on a dead socket.

    def log_message(self, format: str, *args: object) -> None:
        pass


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", 0), SlowHandler)
    worker = Thread(target=server.serve_forever, daemon=True)
    worker.start()
    url = f"http://127.0.0.1:{server.server_port}/slow"
    try:
        try:
            requests.get(url, timeout=(1.0, 0.2))
        except requests.exceptions.Timeout as error:
            print("requests:", type(error).__name__)
            print("  is Timeout:", isinstance(error, requests.exceptions.Timeout))
            print("  is ReadTimeout:", isinstance(error, requests.exceptions.ReadTimeout))

        try:
            httpx.get(url, timeout=httpx.Timeout(1.0, read=0.2))
        except httpx.TimeoutException as error:
            print("httpx:", type(error).__name__)

        limits = httpx.Limits(max_connections=1)
        with httpx.Client(limits=limits, timeout=httpx.Timeout(2.0, pool=0.1)) as client:
            with client.stream("GET", url):  # Holds the only connection.
                try:
                    client.get(url)
                except httpx.PoolTimeout as error:
                    print("httpx pool:", type(error).__name__)
    finally:
        server.shutdown()
        worker.join()
        server.server_close()

    print("requests ConnectTimeout is Timeout:",
          issubclass(requests.exceptions.ConnectTimeout, requests.exceptions.Timeout))
    print("requests ConnectTimeout is ConnectionError:",
          issubclass(requests.exceptions.ConnectTimeout, requests.exceptions.ConnectionError))
    print("requests ReadTimeout is ConnectionError:",
          issubclass(requests.exceptions.ReadTimeout, requests.exceptions.ConnectionError))
    print("httpx ConnectTimeout is TimeoutException:",
          issubclass(httpx.ConnectTimeout, httpx.TimeoutException))


if __name__ == "__main__":
    main()
