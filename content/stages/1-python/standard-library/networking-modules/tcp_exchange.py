"""Run with Python 3.13+: a four-byte protocol on the loopback interface."""

import socket


def recv_exact(connection: socket.socket, count: int) -> bytes:
    data = bytearray()
    while len(data) < count:
        # Two-byte reads deliberately exercise the accumulation loop.
        chunk = connection.recv(min(2, count - len(data)))
        if not chunk:
            raise EOFError("peer closed before the message was complete")
        data.extend(chunk)
    return bytes(data)


def main() -> None:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        listener.settimeout(2.0)
        listener.bind(("127.0.0.1", 0))
        listener.listen(1)
        address = listener.getsockname()
        with socket.create_connection(address, timeout=2.0) as client:
            connection, _peer = listener.accept()
            with connection:
                connection.settimeout(2.0)
                client.sendall(b"ping")
                request = recv_exact(connection, 4)
                connection.sendall(request.upper())
                print("server:", request.decode("ascii"))
                print("client:", recv_exact(client, 4).decode("ascii"))


if __name__ == "__main__":
    main()
