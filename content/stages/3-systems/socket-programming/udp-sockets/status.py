"""A bounded UDP temperature lookup with deterministic invalid replies."""

import socket
import time

MAX_REPLY = 32


def parse_reply(data: bytes, request_id: bytes) -> int | None:
    if len(data) > MAX_REPLY:
        return None
    fields = data.split(b"|")
    if len(fields) != 2 or fields[0] != request_id:
        return None
    if not fields[1].isdigit():
        return None
    value = int(fields[1])
    return value if 0 <= value <= 100 else None


def receive_temperature(
    sock: socket.socket,
    server: tuple[str, int],
    request_id: bytes,
    budget: float,
) -> int:
    deadline = time.monotonic() + budget
    while True:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise TimeoutError("no matching reply")
        sock.settimeout(remaining)
        data, peer = sock.recvfrom(MAX_REPLY + 1)
        if peer != server:
            continue
        value = parse_reply(data, request_id)
        if value is not None:
            return value


def main() -> None:
    with (
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as server,
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as client,
        socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as unrelated,
    ):
        server.bind(("127.0.0.1", 0))
        server.settimeout(1.0)
        client.settimeout(1.0)
        unrelated.settimeout(1.0)
        address = server.getsockname()
        request_id = b"7"  # Fixed only to make this single-request lab repeatable.
        client.sendto(request_id + b"|TEMP", address)
        request, peer = server.recvfrom(32)
        assert request == b"7|TEMP"

        # A matching payload from a different source must not win.
        unrelated.sendto(b"7|99", peer)
        # Inject a stale reply and an oversized reply before the valid one.
        for reply in (b"6|19", b"7|" + b"0" * 40, b"7|21"):
            server.sendto(reply, peer)
        value = receive_temperature(client, address, request_id, 1.0)
        print("temperature:", value)

        client.sendto(b"8|TEMP", address)
        server.recvfrom(32)  # Deliberately consume the request without replying.
        try:
            receive_temperature(client, address, b"8", 0.05)
        except TimeoutError:
            print("second request: outcome unknown")


if __name__ == "__main__":
    main()
