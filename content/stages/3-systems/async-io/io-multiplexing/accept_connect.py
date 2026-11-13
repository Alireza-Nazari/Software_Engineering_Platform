"""Readiness for listening and connecting sockets on loopback (native Python)."""

import errno
import selectors
import socket


def connect_result(port: int) -> str:
    client = socket.socket()
    client.setblocking(False)
    code = client.connect_ex(("127.0.0.1", port))  # Nonblocking: returns at once.
    with selectors.DefaultSelector() as selector:
        selector.register(client, selectors.EVENT_WRITE)
        selector.select(1)  # Write-ready means the attempt finished, either way.
    status = client.getsockopt(socket.SOL_SOCKET, socket.SO_ERROR)
    client.close()
    started = "in progress" if code in (errno.EINPROGRESS, 0) else errno.errorcode[code]
    return f"{started}, SO_ERROR={errno.errorcode.get(status, status)}"


listener = socket.socket()
listener.bind(("127.0.0.1", 0))
listener.listen()
listener.setblocking(False)
port = listener.getsockname()[1]
with selectors.DefaultSelector() as selector:
    selector.register(listener, selectors.EVENT_READ)
    print("no client yet:", bool(selector.select(0)))
    print("connect to listener:", connect_result(port))
    print("listener read-ready:", bool(selector.select(1)))
    conn, _ = listener.accept()
    print("accepted on the listener address:", conn.getsockname() == listener.getsockname())
    conn.close()
    selector.unregister(listener)
listener.close()
closed = socket.socket()
closed.bind(("127.0.0.1", 0))
dead_port = closed.getsockname()[1]
closed.close()
print("connect to closed port:", connect_result(dead_port))
