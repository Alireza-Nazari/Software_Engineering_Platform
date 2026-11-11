"""Run with Python 3.13+: a local HTTP server and a bounded urllib client."""

from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import ProxyHandler, Request, build_opener


class GreetingHandler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        target = urlsplit(self.path)
        if target.path != "/greet":
            self.send_error(404, "Unknown route")
            return
        query = parse_qs(target.query)
        name = query.get("name", ["reader"])[0]
        body = f"Hello, {name}!\n".encode("utf-8")  # noqa: UP012 - Show the encoding.
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format: str, *args: object) -> None:
        # Omit timestamps and client ports from this teaching example.
        pass


def fetch_greeting(url: str) -> str:
    # Keep this local demonstration independent of machine proxy settings.
    opener = build_opener(ProxyHandler({}))
    request = Request(url, headers={"Accept": "text/plain"}, method="GET")
    with opener.open(request, timeout=2.0) as response:
        # urllib already raised HTTPError for 4xx and 5xx and followed redirects,
        # so this only guards other success codes, such as 204.
        if response.status != 200:
            raise ValueError("expected status 200")
        if response.headers.get_content_type() != "text/plain":
            raise ValueError("expected plain text")
        body = response.read(129)
        if len(body) > 128:
            raise ValueError("greeting exceeds 128 bytes")
        # bytes() is only here for mypy --strict: opener.open() is untyped, so
        # without it the return type would be Any. It is not needed at run time.
        return bytes(body).decode("utf-8")


def main() -> None:
    with HTTPServer(("127.0.0.1", 0), GreetingHandler) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        base = f"http://127.0.0.1:{server.server_port}"
        try:
            query = urlencode({"name": "café"})
            print(fetch_greeting(f"{base}/greet?{query}"), end="")
            try:
                fetch_greeting(f"{base}/missing")
            except HTTPError as error:
                print("HTTP error:", error.code)
                error.close()
        except (URLError, TimeoutError) as error:
            raise RuntimeError("local request failed") from error
        finally:
            server.shutdown()
            worker.join()


if __name__ == "__main__":
    main()
