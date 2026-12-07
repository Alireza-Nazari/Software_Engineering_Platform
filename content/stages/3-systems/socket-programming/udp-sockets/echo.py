"""One UDP request and reply on loopback; no background process needed."""

import socket


def main() -> None:
    with (
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as server,
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as client,
    ):
        server.bind(("127.0.0.1", 0))
        server.settimeout(1.0)
        client.settimeout(1.0)
        address = server.getsockname()

        sent = client.sendto(b"hello", address)
        data, peer = server.recvfrom(64)
        server.sendto(data.upper(), peer)
        reply, source = client.recvfrom(64)

        print("accepted bytes:", sent)
        print("reply:", reply)
        print("expected server:", source == address)


if __name__ == "__main__":
    main()
