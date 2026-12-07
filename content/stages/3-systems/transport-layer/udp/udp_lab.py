"""Observe UDP boundaries on loopback; Python 3.13, macOS or Linux."""

import socket


def main() -> None:
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as receiver:
        receiver.bind(("127.0.0.1", 0))
        receiver.settimeout(2)
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sender:
            sender.settimeout(2)
            sender.connect(receiver.getsockname())
            sender.send(b"cat")
            sender.send(b"elephant")
            first, peer = receiver.recvfrom(32)
            second, _ = receiver.recvfrom(32)
            print("separate:", first, second)
            receiver.sendto(b"OK", peer)
            print("reply:", sender.recv(32))

            sender.send(b"ABCDEF")
            print("small buffer:", receiver.recvfrom(3)[0])
            sender.send(b"next")
            print("next read:", receiver.recvfrom(32)[0])

            sender.send(b"")
            print("empty datagram:", receiver.recvfrom(32)[0])
            sender.send(b"still open")
            print("after empty:", receiver.recvfrom(32)[0])

            snapshot = bytes.fromhex("01 00 00 00 0c 00 32")
            sender.send(snapshot + b"extra")
            data, _ = receiver.recvfrom(8)
            print("oversized payload:", len(data), "accepted:", len(data) == 7)

            sender.send(b"turn on")
            lamp_on = receiver.recvfrom(32)[0] == b"turn on"
            # Deliberately omit the reply after applying the command.
            sender.settimeout(0.1)
            try:
                sender.recv(32)
            except TimeoutError:
                print("client outcome: unknown")
            print("actual lamp state:", lamp_on)


if __name__ == "__main__":
    main()
