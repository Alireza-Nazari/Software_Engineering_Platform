import socket


def show_read(reader: socket.socket) -> None:
    try:
        data = reader.recv(4096)
    except BlockingIOError:
        print("WAIT")
        return
    if data == b"":
        print("EOF")
    else:
        print("DATA", data)


reader, writer = socket.socketpair()
with reader, writer:
    reader.setblocking(False)
    show_read(reader)
    writer.sendall(b"PO")
    show_read(reader)
    writer.sendall(b"NG")
    writer.shutdown(socket.SHUT_WR)
    show_read(reader)
    show_read(reader)
