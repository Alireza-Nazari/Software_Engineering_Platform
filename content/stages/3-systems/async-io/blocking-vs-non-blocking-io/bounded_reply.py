import socket
import time


def receive_reply(reader: socket.socket, limit: int, timeout_s: float = 2.0) -> bytes:
    """Read a small EOF-terminated reply within an overall deadline."""
    if limit < 0:
        raise ValueError("Size limit must be nonnegative")
    deadline = time.monotonic() + timeout_s
    result = bytearray()
    while True:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise TimeoutError("Reply deadline exceeded")
        reader.settimeout(remaining)
        chunk = reader.recv(min(1024, limit + 1 - len(result)))
        if time.monotonic() >= deadline:
            raise TimeoutError("Reply deadline exceeded")
        if chunk == b"":
            return bytes(result)
        result.extend(chunk)
        if len(result) > limit:
            raise ValueError("Reply exceeds size limit")


def main() -> None:
    reader, writer = socket.socketpair()
    with reader, writer:
        writer.sendall(b"OK\n")
        writer.shutdown(socket.SHUT_WR)
        print("reply:", receive_reply(reader, limit=16))


if __name__ == "__main__":
    main()
