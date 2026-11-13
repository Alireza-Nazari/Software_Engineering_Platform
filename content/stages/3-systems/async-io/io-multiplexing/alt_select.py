"""Alternative: the two-stream receiver with a raw select.select loop."""

import select
import socket

slow_r, slow_w = socket.socketpair()
fast_r, fast_w = socket.socketpair()
names = {slow_r: "slow", fast_r: "fast"}
buffers = {slow_r: b"", fast_r: b""}
slow_w.sendall(b"hel")
fast_w.sendall(b"ok\n")
fast_w.shutdown(socket.SHUT_WR)
while names:
    readable, _w, _x = select.select(list(names), [], [], 2.0)  # Whole set, every call.
    for sock in readable:
        chunk = sock.recv(4)
        if not chunk:
            del names[sock]  # Stop watching at EOF.
            continue
        buffers[sock] += chunk
        while b"\n" in buffers[sock]:
            line, _sep, buffers[sock] = buffers[sock].partition(b"\n")
            print(f"{names[sock]}: {line.decode('ascii')}")
            if names[sock] == "fast":
                slow_w.sendall(b"lo\n")
                slow_w.shutdown(socket.SHUT_WR)
