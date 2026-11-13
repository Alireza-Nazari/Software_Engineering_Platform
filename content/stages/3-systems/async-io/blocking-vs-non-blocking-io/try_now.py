import socket

reader, writer = socket.socketpair()
with reader, writer:
    reader.setblocking(False)
    try:
        reader.recv(8)
    except BlockingIOError:
        print("No bytes yet; keep working.")
