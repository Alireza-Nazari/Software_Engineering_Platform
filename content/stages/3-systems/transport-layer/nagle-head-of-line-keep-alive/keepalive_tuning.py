"""Tune and inspect idle probes on Linux or macOS without connecting."""

import socket


def main() -> None:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_KEEPALIVE, 1)
        print("SO_KEEPALIVE:", bool(sock.getsockopt(socket.SOL_SOCKET, socket.SO_KEEPALIVE)))
        if hasattr(socket, "TCP_KEEPIDLE"):
            idle_name = "TCP_KEEPIDLE"
            idle_option = socket.TCP_KEEPIDLE
        else:
            idle_name = "TCP_KEEPALIVE"
            idle_option = socket.TCP_KEEPALIVE
        sock.setsockopt(socket.IPPROTO_TCP, idle_option, 60)
        print(f"{idle_name} (seconds):", sock.getsockopt(socket.IPPROTO_TCP, idle_option))
        if hasattr(socket, "TCP_KEEPINTVL"):
            sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_KEEPINTVL, 10)
            print("TCP_KEEPINTVL (seconds):",
                  sock.getsockopt(socket.IPPROTO_TCP, socket.TCP_KEEPINTVL))
        if hasattr(socket, "TCP_KEEPCNT"):
            sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_KEEPCNT, 3)
            print("TCP_KEEPCNT:", sock.getsockopt(socket.IPPROTO_TCP, socket.TCP_KEEPCNT))


if __name__ == "__main__":
    main()
