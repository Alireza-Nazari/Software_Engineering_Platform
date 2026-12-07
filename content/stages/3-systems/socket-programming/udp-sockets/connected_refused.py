"""Observe an asynchronous UDP port-unreachable error on macOS."""

import socket


def main() -> None:
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as reserved:
        reserved.bind(("127.0.0.1", 0))
        closed_address = reserved.getsockname()

    # Closing releases this port; another process could claim it before the send.
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as client:
        client.settimeout(1.0)
        client.connect(closed_address)
        print("accepted bytes:", client.send(b"PING"))
        try:
            client.recv(64)
        except ConnectionRefusedError:
            print("receive: ConnectionRefusedError")
        except TimeoutError:
            print("receive: timeout (no ICMP error observed)")


if __name__ == "__main__":
    main()
