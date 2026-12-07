"""Inspect MSG_TRUNC; checked on macOS, same on Linux (requires recvmsg)."""

import socket


def main() -> None:
    with (
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as receiver,
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sender,
    ):
        receiver.bind(("127.0.0.1", 0))
        receiver.settimeout(1.0)
        sender.settimeout(1.0)
        for message in (b"abc", b"abcdef"):
            sender.sendto(message, receiver.getsockname())
            data, _, flags, _ = receiver.recvmsg(3)
            print(data, "truncated:", bool(flags & socket.MSG_TRUNC))


if __name__ == "__main__":
    main()
