"""Show the real bytes of one local HTTP/1.1 exchange; no internet needed."""

import socket
from threading import Thread

from lifecycle_demo import BookHandler
from http.server import HTTPServer

REQUEST = b"GET /books/7 HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n"


def main() -> None:
    with HTTPServer(("127.0.0.1", 0), BookHandler) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            with socket.create_connection(("127.0.0.1", server.server_port), timeout=3) as sock:
                sock.sendall(REQUEST)
                chunks = []
                while chunk := sock.recv(4096):  # empty bytes: server closed
                    chunks.append(chunk)
        finally:
            server.shutdown()
            worker.join()
    raw = b"".join(chunks)
    print("sent:", repr(REQUEST))
    head, body = raw.split(b"\r\n\r\n", 1)
    for line in head.split(b"\r\n"):
        if line.startswith((b"Date:", b"Server:")):
            continue  # these change on every run
        print("got line:", repr(line))
    print("got body:", repr(body))


if __name__ == "__main__":
    main()
