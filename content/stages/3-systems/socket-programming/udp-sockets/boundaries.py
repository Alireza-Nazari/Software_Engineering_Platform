"""Observe short receives and empty datagrams; checked on macOS, same on Linux."""

import socket


def main() -> None:
    with (
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as receiver,
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sender,
    ):
        receiver.bind(("127.0.0.1", 0))
        receiver.settimeout(1.0)
        sender.settimeout(1.0)
        address = receiver.getsockname()

        sender.sendto(b"abcdef", address)
        print("short receive:", receiver.recvfrom(3)[0])
        sender.sendto(b"NEXT", address)
        print("next message:", receiver.recvfrom(64)[0])
        sender.sendto(b"", address)
        print("empty message:", receiver.recvfrom(64)[0])

        receiver.settimeout(0.05)
        try:
            receiver.recvfrom(64)
        except TimeoutError:
            print("empty queue: timeout")


if __name__ == "__main__":
    main()
