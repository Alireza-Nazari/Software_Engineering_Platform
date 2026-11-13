from contextlib import ExitStack
import selectors
import socket


def main() -> None:
    with ExitStack() as resources:
        selector = resources.enter_context(selectors.DefaultSelector())
        readers: list[socket.socket] = []
        peers: dict[str, socket.socket] = {}
        for label in ("A", "B", "C"):
            reader, peer = socket.socketpair()
            resources.enter_context(reader)
            resources.enter_context(peer)
            reader.setblocking(False)
            peer.settimeout(1.0)
            readers.append(reader)
            peers[label] = peer
            selector.register(reader, selectors.EVENT_READ, data=label)

        try:
            peers["B"].sendall(b"x")
            events = selector.select(timeout=1.0)
            observed: list[tuple[str, str]] = []
            for key, _ in events:
                ready_socket = key.fileobj
                assert isinstance(ready_socket, socket.socket)
                try:
                    data = ready_socket.recv(1)
                except BlockingIOError:
                    continue
                observed.append((str(key.data), data.decode("ascii")))
            observed.sort()
            assert observed == [("B", "x")], observed
            print("monitored:", len(readers))
            print("received:", observed)
            print("idle:", len(readers) - len(observed))
        finally:
            for reader in readers:
                selector.unregister(reader)


if __name__ == "__main__":
    main()
