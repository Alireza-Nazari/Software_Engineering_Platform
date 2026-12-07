"""Usage: python3 bind_scope_demo.py [LAN_IPV4]

Show that a loopback-only TCP server is unreachable at the host's LAN address."""

import socket
import sys


def lan_address():
    # A UDP connect sends no packet; it only asks the kernel which local address it would use.
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
        probe.connect(("192.0.2.1", 9))
        return probe.getsockname()[0]


def try_connect(host, port):
    try:
        with socket.create_connection((host, port), timeout=1):
            return "connected"
    except OSError as error:
        return type(error).__name__


with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as server:
    server.bind(("127.0.0.1", 0))  # Wrong for remote clients: loopback only.
    server.listen()
    port = server.getsockname()[1]
    lan = sys.argv[1] if len(sys.argv) > 1 else lan_address()
    print("server bound to:", server.getsockname()[0])
    print("to 127.0.0.1:", try_connect("127.0.0.1", port))
    print("to LAN address:", try_connect(lan, port))
