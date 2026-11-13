import socket


def receive_reply(reader: socket.socket, limit: int) -> bytes:
    """Read a small EOF-terminated reply within an overall deadline."""
    import time

    if limit < 0:
        raise ValueError("Size limit must be nonnegative")
    deadline = time.monotonic() + 2.0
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
