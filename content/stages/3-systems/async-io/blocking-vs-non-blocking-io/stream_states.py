import socket


def show_read(reader: socket.socket) -> None:
    try:
        data = reader.recv(1)
    except BlockingIOError:
        print("WAIT")
        return
    if data == b"":
        print("EOF")
    else:
        print("DATA", data)


def main() -> None:
    reader, writer = socket.socketpair()
    with reader, writer:
        reader.setblocking(False)
        show_read(reader)
        writer.sendall(b"AB")
        show_read(reader)
        show_read(reader)
        show_read(reader)
        writer.shutdown(socket.SHUT_WR)
        show_read(reader)


if __name__ == "__main__":
    main()
