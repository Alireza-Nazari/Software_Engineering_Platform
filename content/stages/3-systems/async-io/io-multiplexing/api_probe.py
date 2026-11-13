"""Compare readiness interfaces using one local socket pair (native Python)."""

from contextlib import closing
import select
import socket
import sys


def probe(backend: str) -> None:
    if backend not in ("select", "poll", "epoll", "kqueue"):
        raise ValueError("unknown backend")
    if not hasattr(select, backend):
        print(f"{backend}: unavailable on {sys.platform}")
        return
    reader, writer = socket.socketpair()
    with reader, writer:
        reader.setblocking(False)
        writer.sendall(b"hi")  # Tiny, bounded fixture; writer is not a handler.
        fd = reader.fileno()
        if backend == "select":
            readable, _, _ = select.select([reader], [], [], 1.0)
            ready = reader in readable
        elif backend == "poll":
            poller = select.poll()
            poller.register(fd, select.POLLIN)
            ready = any(n == fd and mask & select.POLLIN
                        for n, mask in poller.poll(1000))
            poller.unregister(fd)
        elif backend == "epoll":
            with select.epoll() as epoller:
                epoller.register(fd, select.EPOLLIN)
                ready = any(n == fd and mask & select.EPOLLIN
                            for n, mask in epoller.poll(1.0))
                epoller.unregister(fd)
        elif backend == "kqueue":
            with closing(select.kqueue()) as queue:
                change = select.kevent(fd, filter=select.KQ_FILTER_READ,
                                       flags=select.KQ_EV_ADD)
                events = queue.control([change], 1, 1.0)
                ready = any(e.ident == fd and e.filter == select.KQ_FILTER_READ
                            and not e.flags & select.KQ_EV_ERROR for e in events)
                remove = select.kevent(fd, filter=select.KQ_FILTER_READ,
                                       flags=select.KQ_EV_DELETE)
                queue.control([remove], 0, 0)
        if not ready:
            raise TimeoutError("fixture did not become readable")
        print(backend, "ready:", ready)
        print("received:", reader.recv(2).decode("ascii"))


if __name__ == "__main__":
    probe(sys.argv[1] if len(sys.argv) > 1 else "select")
