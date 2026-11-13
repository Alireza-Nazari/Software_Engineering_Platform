"""Show that Python's select.select inherits the C fd_set limit (native Python)."""

import select
import selectors
import socket

socks = [socket.socket() for _ in range(1030)]  # Raises fd numbers above 1023.
last = socks[-1]
print("fd number:", last.fileno())
try:
    select.select([last], [], [], 0)
except ValueError as error:
    print("select.select:", error)
with selectors.DefaultSelector() as selector:
    selector.register(last, selectors.EVENT_READ)
    print("DefaultSelector:", len(selector.select(0)), "ready, no error")
for sock in socks:
    sock.close()
