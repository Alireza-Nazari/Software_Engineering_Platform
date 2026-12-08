"""Two-byte big-endian byte length followed by at most 1024 payload bytes."""

import socket
from collections.abc import Callable

MAX_PAYLOAD = 1024


def recv_exact(recv: Callable[[int], bytes], size: int) -> bytes:
    if size < 0:
        raise ValueError("negative size")
    data = bytearray()
    while len(data) < size:
        chunk = recv(size - len(data))
        if not chunk:
            raise EOFError("connection ended inside a frame")
        data.extend(chunk)
    return bytes(data)


def recv_frame(sock: socket.socket) -> bytes | None:
    # A missing first byte means clean EOF between frames.
    first = sock.recv(1)
    if not first:
        return None
    header = first + recv_exact(sock.recv, 1)
    size = int.from_bytes(header, "big")
    if size > MAX_PAYLOAD:
        raise ValueError("frame too large")
    return recv_exact(sock.recv, size)


def send_frame(sock: socket.socket, payload: bytes) -> None:
    if len(payload) > MAX_PAYLOAD:
        raise ValueError("frame too large")
    header = len(payload).to_bytes(2, "big")
    sock.sendall(header + payload)
