"""One receive returns one datagram, even with room for both."""

import socket


def main() -> None:
    with (
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as inbox,
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sender,
    ):
        inbox.bind(("127.0.0.1", 0))
        inbox.settimeout(1.0)
        sender.settimeout(1.0)
        for message in (b"hi", b"there"):
            sender.sendto(message, inbox.getsockname())
        for _ in range(2):
            print(inbox.recvfrom(64)[0])


if __name__ == "__main__":
    main()
