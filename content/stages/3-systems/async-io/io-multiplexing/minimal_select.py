"""Smallest readiness wait: one socket pair, one select call (native Python)."""

import select
import socket

reader, writer = socket.socketpair()
print("before send:", select.select([reader], [], [], 0.1)[0] == [reader])
writer.sendall(b"hi")
print("after send:", select.select([reader], [], [], 1.0)[0] == [reader])
print("received:", reader.recv(2))
reader.close()
writer.close()
