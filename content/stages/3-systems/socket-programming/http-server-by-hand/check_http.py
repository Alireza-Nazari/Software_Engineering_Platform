"""Run finite loopback exchanges; no persistent server or dependencies."""

import socket
from concurrent.futures import ThreadPoolExecutor

from tiny_http import MAX_HEAD, handle


def exchange(listener: socket.socket, request: bytes, *, end_input: bool = False) -> bytes:
    def accept_one() -> None:
        conn, _address = listener.accept()
        handle(conn)

    with ThreadPoolExecutor(max_workers=1) as pool:
        worker = pool.submit(accept_one)
        with socket.create_connection(listener.getsockname(), timeout=5) as client:
            client.sendall(request)
            if end_input:
                client.shutdown(socket.SHUT_WR)
            response = bytearray()
            while chunk := client.recv(4096):
                response.extend(chunk)
        worker.result(timeout=5)
    return bytes(response)


def main() -> None:
    prefix = b"GET /health HTTP/1.1\r\nHost: localhost\r\nX-Fill: "
    full_head = prefix + b"a" * (MAX_HEAD - len(prefix) - 4) + b"\r\n\r\n"
    unfinished_head = prefix + b"a" * (MAX_HEAD - len(prefix))
    cases = [
        ("GET /", b"GET / HTTP/1.1\r\nHost: localhost\r\n\r\n", 200, 14, "Hello, café!\n".encode()),
        ("GET /health", b"GET /health HTTP/1.1\r\nHost: localhost\r\n\r\n", 200, 3, b"ok\n"),
        ("HEAD /", b"HEAD / HTTP/1.1\r\nHost: localhost\r\n\r\n", 200, 14, b""),
        ("GET /missing", b"GET /missing HTTP/1.1\r\nHost: localhost\r\n\r\n", 404, 10, b"Not found\n"),
        ("POST /", b"POST / HTTP/1.1\r\nHost: localhost\r\nContent-Length: 0\r\n\r\n", 405, 0, b""),
        ("missing Host", b"GET / HTTP/1.1\r\n\r\n", 400, 0, b""),
        ("query", b"GET /health?source=lab HTTP/1.1\r\nHost: localhost\r\n\r\n", 200, 3, b"ok\n"),
        ("HEAD /missing", b"HEAD /missing HTTP/1.1\r\nHost: localhost\r\n\r\n", 404, 10, b""),
        ("duplicate Host", b"GET / HTTP/1.1\r\nHost: localhost\r\nhost: localhost\r\n\r\n", 400, 0, b""),
        ("bad escape", b"GET /bad%ZZ HTTP/1.1\r\nHost: localhost\r\n\r\n", 400, 0, b""),
        ("bad path", b"GET /bad[part] HTTP/1.1\r\nHost: localhost\r\n\r\n", 400, 0, b""),
        ("body declared", b"GET / HTTP/1.1\r\nHost: localhost\r\nContent-Length: 1\r\n\r\n", 413, 0, b""),
        ("expectation", b"GET / HTTP/1.1\r\nHost: localhost\r\nExpect: 100-continue\r\n\r\n", 417, 0, b""),
        ("transfer coding", b"GET / HTTP/1.1\r\nHost: localhost\r\nTransfer-Encoding: chunked\r\n\r\n", 501, 0, b""),
        ("framing conflict", b"GET / HTTP/1.1\r\nHost: localhost\r\nTransfer-Encoding: chunked\r\nContent-Length: 0\r\n\r\n", 400, 0, b""),
        ("unknown method", b"BREW / HTTP/1.1\r\nHost: localhost\r\n\r\n", 501, 0, b""),
        ("version", b"GET / HTTP/1.0\r\nHost: localhost\r\n\r\n", 505, 0, b""),
        ("exact head limit", full_head, 200, 3, b"ok\n"),
        ("head too large", unfinished_head, 431, 0, b""),
        ("lowercase method", b"get / HTTP/1.1\r\nHost: localhost\r\n\r\n", 501, 0, b""),
        ("space before colon", b"GET / HTTP/1.1\r\nHost : localhost\r\n\r\n", 400, 0, b""),
        ("duplicate length", b"GET / HTTP/1.1\r\nHost: localhost\r\nContent-Length: 0\r\ncontent-length: 0\r\n\r\n", 400, 0, b""),
        ("signed length", b"GET / HTTP/1.1\r\nHost: localhost\r\nContent-Length: +0\r\n\r\n", 400, 0, b""),
        ("zero length", b"GET /health HTTP/1.1\r\nHost: localhost\r\nContent-Length: 000\r\n\r\n", 200, 3, b"ok\n"),
        ("encoded path", b"GET /%68ealth HTTP/1.1\r\nHost: localhost\r\n\r\n", 404, 10, b"Not found\n"),
        ("invalid Host port", b"GET / HTTP/1.1\r\nHost: localhost:65536\r\n\r\n", 400, 0, b""),
        ("case-insensitive Host", b"GET /health HTTP/1.1\r\nhOsT: LOCALHOST:8080\r\n\r\n", 200, 3, b"ok\n"),
        ("HEAD rejected", b"HEAD / HTTP/1.1\r\n\r\n", 400, 0, b""),
    ]
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen(1)
        listener.settimeout(5)
        for label, request, status, length, expected in cases:
            response = exchange(listener, request)
            head, body = response.split(b"\r\n\r\n", 1)
            lines = head.decode("ascii").split("\r\n")
            assert int(lines[0].split()[1]) == status
            assert f"Content-Length: {length}" in lines
            assert "Connection: close" in lines
            assert "Content-Type: text/plain; charset=utf-8" in lines
            assert sum(line.startswith("Date: ") for line in lines) == 1
            assert body == expected
            if status == 405:
                assert "Allow: GET, HEAD" in lines
            print(f"{label}: {status}, length={length}, body={body!r}")
        assert exchange(listener, b"GET /", end_input=True) == b""
        print("incomplete head: closed without response")
        assert exchange(listener, b"GET /health HTTP/1.1\r\nHost: localhost\r\n\r\n", end_input=True).endswith(b"ok\n")
        print("complete head after client EOF: response delivered")


if __name__ == "__main__":
    main()
