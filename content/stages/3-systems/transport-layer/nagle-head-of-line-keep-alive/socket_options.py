"""Inspect independent socket settings without opening a connection."""

import socket


def main() -> None:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_KEEPALIVE, 1)
        sock.settimeout(2.0)
        print("TCP_NODELAY:", bool(sock.getsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY)))
        print("SO_KEEPALIVE:", bool(sock.getsockopt(socket.SOL_SOCKET, socket.SO_KEEPALIVE)))
        print("operation timeout:", sock.gettimeout())


if __name__ == "__main__":
    main()
