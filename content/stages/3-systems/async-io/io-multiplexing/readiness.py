"""Readiness survives a partial read and can also report end of stream."""

import selectors
import socket


reader, writer = socket.socketpair()
with reader, writer, selectors.DefaultSelector() as selector:
    reader.setblocking(False)
    selector.register(reader, selectors.EVENT_READ)
    print("empty:", bool(selector.select(0)))
    writer.sendall(b"AB")
    print("after send:", bool(selector.select(1)))
    print("first:", reader.recv(1))
    print("still ready:", bool(selector.select(0)))
    print("second:", reader.recv(1))
    try:
        reader.recv(1)
    except BlockingIOError:
        print("drained: would block")
    writer.shutdown(socket.SHUT_WR)
    print("after shutdown:", bool(selector.select(1)))
    print("EOF:", reader.recv(1))
    selector.unregister(reader)
