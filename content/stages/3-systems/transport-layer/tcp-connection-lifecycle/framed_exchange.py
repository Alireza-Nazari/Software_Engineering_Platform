"""Two length-prefixed exchanges on one local TCP connection; Python 3.13."""

import socket


def receive_exactly(sock: socket.socket, count: int) -> bytes:
    data = bytearray()
    while len(data) < count:
        chunk = sock.recv(count - len(data))
        if not chunk:
            raise EOFError("peer ended the stream before the frame was complete")
        data.extend(chunk)
    return bytes(data)


def send_frame(sock: socket.socket, payload: bytes) -> None:
    if len(payload) > 1024:
        raise ValueError("frame exceeds the demo limit")
    # Four bytes, most significant first, describe the payload length.
    sock.sendall(len(payload).to_bytes(4, "big") + payload)


def receive_frame(sock: socket.socket) -> bytes:
    size = int.from_bytes(receive_exactly(sock, 4), "big")
    if size > 1024:
        raise ValueError("frame exceeds the demo limit")
    return receive_exactly(sock, size)


def exchange() -> None:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen(1)
        listener.settimeout(2.0)
        with socket.create_connection(listener.getsockname(), timeout=2.0) as client:
            connection, _ = listener.accept()
            with connection as server:
                server.settimeout(2.0)
                for request in (b"first", b"second"):
                    send_frame(client, request)
                    received = receive_frame(server)
                    send_frame(server, b"received:" + received)
                    print("client received:", repr(receive_frame(client)))
                client.shutdown(socket.SHUT_WR)
                assert server.recv(1) == b""
                server.shutdown(socket.SHUT_WR)
                assert client.recv(1) == b""
                print("two requests, one connection")


if __name__ == "__main__":
    exchange()
