"""One readiness notification, using native Python 3.13."""

import selectors
import socket


def main() -> None:
    reader, writer = socket.socketpair()
    with reader, writer, selectors.DefaultSelector() as selector:
        reader.setblocking(False)
        selector.register(reader, selectors.EVENT_READ, data="reader")
        print("before:", len(selector.select(timeout=0)))
        writer.sendall(b"h")
        events = selector.select(timeout=1)
        assert len(events) == 1
        key, mask = events[0]
        print("ready:", key.data, bool(mask & selectors.EVENT_READ))
        print("received:", reader.recv(1))
        print("after:", len(selector.select(timeout=0)))
        selector.unregister(reader)


if __name__ == "__main__":
    main()
