"""Read a bounded response using one deadline; demonstrate with local sockets."""

import socket
import time


def receive_exact(sock: socket.socket, size: int, deadline: float) -> bytes:
    if not 1 <= size <= 4096:
        raise ValueError("response size must be 1..4096 bytes")
    previous_timeout = sock.gettimeout()
    received = bytearray()
    try:
        while len(received) < size:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise TimeoutError("response deadline expired")
            sock.settimeout(remaining)
            chunk = sock.recv(size - len(received))
            if not chunk:
                raise EOFError("peer closed before the complete response")
            received.extend(chunk)
        if time.monotonic() >= deadline:
            raise TimeoutError("response completed too late")
        return bytes(received)
    finally:
        sock.settimeout(previous_timeout)


def main() -> None:
    client, peer = socket.socketpair()
    with client, peer:
        peer.sendall(b"OK!\n")
        print("response:", receive_exact(client, 4, time.monotonic() + 2.0))
        try:
            receive_exact(client, 4, time.monotonic() - 1.0)
        except TimeoutError:
            print("expired budget: stopped before reading")
        peer.shutdown(socket.SHUT_WR)
        try:
            receive_exact(client, 4, time.monotonic() + 2.0)
        except EOFError:
            print("closed peer: incomplete response")


if __name__ == "__main__":
    main()
