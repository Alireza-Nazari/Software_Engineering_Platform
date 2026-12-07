"""UDP connect selects a peer without a TCP handshake."""

import socket


def main() -> None:
    with (
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as server,
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as client,
    ):
        server.bind(("127.0.0.1", 0))
        server.settimeout(1.0)
        client.settimeout(1.0)
        client.connect(server.getsockname())

        client.send(b"PING")
        request, peer = server.recvfrom(64)
        server.sendto(request.lower(), peer)

        print("peer selected:", client.getpeername() == server.getsockname())
        print("reply:", client.recv(64))


if __name__ == "__main__":
    main()
