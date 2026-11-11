"""Run a local HTTP/1.1 conditional-GET exchange using only Python 3.13."""

from hashlib import sha256
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, HTTPServer
import re
from threading import Thread


def matches(header: str | None, current: str) -> bool:
    """Evaluate If-None-Match for an existing representation, using weak comparison."""
    if header is None:
        return False
    if header.strip() == "*":
        return True
    tag = r'(?:W/)?"[\x21\x23-\x7e\x80-\xff]*"'
    # Empty list elements are allowed; commas inside quoted tags are not separators.
    field = rf'[ \t]*(?:{tag})?[ \t]*(?:,[ \t]*(?:{tag})?[ \t]*)*'
    if re.fullmatch(field, header) is None:
        raise ValueError("Malformed If-None-Match")
    return any(
        match.group().removeprefix("W/") == current.removeprefix("W/")
        for match in re.finditer(tag, header)
    )


class CatalogHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    representation = b'{"name":"Tea","price":4}'

    def do_GET(self) -> None:
        if self.path != "/products/7":
            self.send_error(404)
            return
        # One immutable snapshot supplies both the validator and the body.
        body = type(self).representation
        etag = '"' + sha256(body).hexdigest() + '"'
        values = self.headers.get_all("If-None-Match")
        conditional = ",".join(values) if values is not None else None
        try:
            unchanged = matches(conditional, etag)
        except ValueError:
            self.send_error(400, "Malformed If-None-Match")
            return
        self.send_response(304 if unchanged else 200)  # Adds Date automatically.
        self.send_header("Cache-Control", "public, max-age=0, must-revalidate")
        self.send_header("ETag", etag)
        if not unchanged:
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if not unchanged:
            self.wfile.write(body)

    def log_message(self, format: str, *args: object) -> None:
        pass  # Keep the demonstration output deterministic.


def run_demo() -> None:
    CatalogHandler.representation = b'{"name":"Tea","price":4}'
    with HTTPServer(("127.0.0.1", 0), CatalogHandler) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        client = HTTPConnection("127.0.0.1", server.server_port, timeout=5)
        try:
            client.request("GET", "/products/7")
            response = client.getresponse()
            saved_body = response.read()
            saved_tag = response.getheader("ETag")
            assert response.status == 200 and saved_tag is not None
            print("first:", response.status, saved_body.decode())

            client.request("GET", "/products/7", headers={"If-None-Match": saved_tag})
            response = client.getresponse()
            validation_body = response.read()
            assert response.status == 304 and validation_body == b""
            assert response.getheader("ETag") == saved_tag
            assert response.getheader("Cache-Control") == "public, max-age=0, must-revalidate"
            print("unchanged:", response.status, "body bytes:", len(validation_body))
            print("cached:", saved_body.decode())

            CatalogHandler.representation = b'{"name":"Tea","price":5}'
            client.request("GET", "/products/7", headers={"If-None-Match": saved_tag})
            response = client.getresponse()
            saved_body = response.read()
            assert response.status == 200 and response.getheader("ETag") != saved_tag
            print("changed:", response.status, saved_body.decode())
        finally:
            client.close()
            server.shutdown()
            worker.join()


if __name__ == "__main__":
    run_demo()
