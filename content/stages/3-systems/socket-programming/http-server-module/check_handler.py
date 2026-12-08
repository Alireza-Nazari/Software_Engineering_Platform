"""Run a finite loopback check, then close the client and the server."""

from http.client import HTTPConnection
from http.server import HTTPServer
from socket import create_connection
from threading import Thread

from hello_handler import GreetingHandler


class QuietHandler(GreetingHandler):
    def log_message(self, format: str, *args: object) -> None:
        # Keep request logs and their timestamps out of the output.
        pass


def check_one_connection(client: HTTPConnection) -> None:
    """Send GET, HEAD, GET on one client and prove it reused one socket."""
    requests = [
        ("GET", "/hello", "café\n".encode("utf-8"), "6"),
        ("HEAD", "/hello", b"", "6"),
        ("GET", "/health?probe=1", b"ok\n", "3"),
    ]
    first_socket = None
    for method, path, expected_body, expected_length in requests:
        client.request(method, path)  # Opens the socket on the first call.
        if first_socket is None:
            first_socket = client.sock
        # The same socket object means the connection stayed open.
        assert client.sock is first_socket, "Connection was replaced"
        response = client.getresponse()
        body = response.read()
        assert response.status == 200
        assert response.version == 11
        assert body == expected_body
        assert response.getheader("Content-Length") == expected_length
        print(method, path, response.status, expected_length, repr(body))


def check_error_responses(client: HTTPConnection) -> None:
    """Check 404 and 501 lengths, then HEAD for the same missing path."""
    get_length = ""
    for method, path, status in [("GET", "/missing", 404), ("POST", "/hello", 501)]:
        client.request(method, path)
        response = client.getresponse()
        body = response.read()
        assert response.status == status
        assert int(response.getheader("Content-Length", "0")) == len(body)
        if status == 404:
            get_length = str(len(body))
        print(method, path, status)
    client.request("HEAD", "/missing")
    response = client.getresponse()
    assert response.status == 404
    assert response.read() == b""
    assert response.getheader("Content-Length") == get_length
    print("HEAD /missing 404 with matching GET length")


def check_head_on_wire(port: int) -> None:
    """Read raw bytes: HTTPResponse.read() hides an illegal HEAD body."""
    with create_connection(("127.0.0.1", port), timeout=3) as connection:
        connection.sendall(
            b"HEAD /hello HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n"
        )
        with connection.makefile("rb") as incoming:
            raw = incoming.read()
    headers, separator, body = raw.partition(b"\r\n\r\n")
    assert separator, "Missing header terminator"
    assert headers.startswith(b"HTTP/1.1 200 OK\r\n")
    assert b"\r\nContent-Length: 6\r\n" in headers + b"\r\n"
    assert body == b"", "HEAD must not send body bytes"
    print("HEAD raw body:", repr(body))


def main() -> None:
    with HTTPServer(("127.0.0.1", 0), QuietHandler) as server:
        worker = Thread(target=server.serve_forever, kwargs={"poll_interval": 0.05})
        worker.start()
        client = HTTPConnection("127.0.0.1", server.server_port, timeout=3)
        try:
            check_one_connection(client)
            check_error_responses(client)
            check_head_on_wire(server.server_port)
        finally:
            client.close()
            server.shutdown()
            worker.join()


if __name__ == "__main__":
    main()
