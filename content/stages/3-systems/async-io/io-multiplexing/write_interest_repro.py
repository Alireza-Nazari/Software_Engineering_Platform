"""Count waits that return at once when write interest stays on (native Python)."""

import selectors
import socket


def immediate_waits(events: int, rounds: int = 5) -> int:
    reader, writer = socket.socketpair()
    with reader, writer, selectors.DefaultSelector() as selector:
        writer.setblocking(False)
        selector.register(writer, events)
        count = sum(bool(selector.select(0.2)) for _ in range(rounds))
        selector.unregister(writer)
    return count


pending = b""  # Nothing is queued for this connection.
print("read+write interest:", immediate_waits(selectors.EVENT_READ | selectors.EVENT_WRITE), "of 5 returned at once")
fixed = selectors.EVENT_READ | (selectors.EVENT_WRITE if pending else 0)
print("interest from pending:", immediate_waits(fixed), "of 5 returned at once")
