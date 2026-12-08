"""A teaching subset of HTTP/1.1, for local experiments on Python 3.13."""

import re
import socket
import time
from email.utils import formatdate
from http import HTTPStatus

MAX_HEAD = 8192
READ_SECONDS = 3.0
TOKEN = re.compile(rb"[!#$%&'*+.^_`|~0-9A-Za-z-]+")
TARGET = re.compile(rb"/(?:[A-Za-z0-9._~!$&'()*+,;=:@/?-]|%[0-9A-Fa-f]{2})*")


class RequestError(Exception):
    def __init__(self, status: int) -> None:
        super().__init__(status)
        self.status = status


def read_head(conn: socket.socket) -> tuple[bytes, bytes]:
    """Return the head without its terminator, plus any bytes read beyond it."""
    data = bytearray()
    deadline = time.monotonic() + READ_SECONDS
    search_from = 0
    while True:
        end = data.find(b"\r\n\r\n", search_from)
        if end != -1:
            return bytes(data[:end]), bytes(data[end + 4:])
        if len(data) >= MAX_HEAD:
            raise RequestError(431)
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise TimeoutError("header deadline")
        conn.settimeout(remaining)
        chunk = conn.recv(min(2048, MAX_HEAD - len(data)))
        if not chunk:
            raise EOFError("incomplete request head")
        search_from = max(0, len(data) - 3)
        data.extend(chunk)


def parse_request(head: bytes) -> tuple[str, str]:
    lines = head.split(b"\r\n")
    parts = lines[0].split(b" ")
    if len(parts) != 3:
        raise RequestError(400)
    method, target, version = parts
    if not TOKEN.fullmatch(method):
        raise RequestError(400)
    if not re.fullmatch(rb"HTTP/[0-9]\.[0-9]", version):
        raise RequestError(400)
    if version != b"HTTP/1.1":
        raise RequestError(505)
    if not TARGET.fullmatch(target):
        raise RequestError(400)

    fields: dict[bytes, bytes] = {}
    for line in lines[1:]:
        name, colon, value = line.partition(b":")
        if not colon or not TOKEN.fullmatch(name):
            raise RequestError(400)
        if any(c != 9 and (c < 32 or c > 126) for c in value):
            raise RequestError(400)
        key = name.lower()
        if key in fields:  # Deliberately reject all repeated fields in this lab.
            raise RequestError(400)
        fields[key] = value.strip(b" \t")

    host = fields.get(b"host", b"").lower()
    if not re.fullmatch(rb"(?:localhost|127\.0\.0\.1)(?::[0-9]{1,5})?", host):
        raise RequestError(400)
    if b":" in host and not 1 <= int(host.split(b":")[1]) <= 65535:
        raise RequestError(400)
    if b"transfer-encoding" in fields:
        raise RequestError(400 if b"content-length" in fields else 501)
    length = fields.get(b"content-length", b"0")
    if not length or not length.isdigit():
        raise RequestError(400)
    if length.strip(b"0"):  # Avoid converting an untrusted, possibly huge integer.
        raise RequestError(413)
    if b"expect" in fields:
        raise RequestError(417)
    if method not in (b"GET", b"HEAD"):
        known = (b"POST", b"PUT", b"DELETE", b"PATCH", b"OPTIONS", b"TRACE", b"CONNECT")
        raise RequestError(405 if method in known else 501)
    return method.decode("ascii"), target.decode("ascii")


def route(target: str) -> tuple[int, bytes]:
    path = target.partition("?")[0]
    if path == "/":
        return 200, "Hello, café!\n".encode("utf-8")
    if path == "/health":
        return 200, b"ok\n"
    return 404, b"Not found\n"


def make_response(status: int, body: bytes, *, head_only: bool = False) -> bytes:
    fields = [
        f"HTTP/1.1 {status} {HTTPStatus(status).phrase}",
        f"Date: {formatdate(usegmt=True)}",
        "Content-Type: text/plain; charset=utf-8",
        f"Content-Length: {len(body)}",
        "Connection: close",
    ]
    if status == 405:
        fields.append("Allow: GET, HEAD")
    head = ("\r\n".join(fields) + "\r\n\r\n").encode("ascii")
    return head + (b"" if head_only else body)


def handle(conn: socket.socket) -> None:
    with conn:
        try:
            try:
                head, _unused = read_head(conn)
                method, target = parse_request(head)
                status, body = route(target)
                response = make_response(status, body, head_only=method == "HEAD")
            except RequestError as error:
                response = make_response(error.status, b"")
            conn.settimeout(READ_SECONDS)
            conn.sendall(response)
        except (OSError, EOFError):
            # The peer may disappear or leave an incomplete head. Release its socket.
            return


def serve() -> None:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        listener.bind(("127.0.0.1", 8080))
        listener.listen(16)
        print("Listening on http://127.0.0.1:8080", flush=True)
        while True:
            conn, _address = listener.accept()
            handle(conn)


if __name__ == "__main__":
    try:
        serve()
    except KeyboardInterrupt:
        print("Stopped")
