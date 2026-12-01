"""Send one datagram through IPv4 loopback, print stable fields, and exit."""

import socket

with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as receiver:
    receiver.settimeout(1)
    receiver.bind(("127.0.0.1", 0))  # Port 0 asks the OS for an available port.
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sender:
        sender.sendto(b"hello", receiver.getsockname())
    data, peer = receiver.recvfrom(64)
    print("receiver:", receiver.getsockname()[0])
    print("sender:", peer[0])
    print("message:", data.decode("ascii"))
