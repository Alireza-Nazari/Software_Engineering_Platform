"""Compare readiness interfaces using one local socket pair (native Python)."""

from collections.abc import Callable
from contextlib import closing
import select
import socket
import sys

BACKENDS = ("select", "poll", "epoll", "kqueue")


def ready_select(reader: socket.socket) -> bool:
    readable, _, _ = select.select([reader], [], [], 1.0)
    return reader in readable


def ready_poll(reader: socket.socket) -> bool:
    fd = reader.fileno()
    poller = select.poll()
    poller.register(fd, select.POLLIN)
    ready = any(n == fd and mask & select.POLLIN for n, mask in poller.poll(1000))
    poller.unregister(fd)
    return ready


# mypy narrows on sys.platform, so each native API is defined only where it exists.
READY: dict[str, Callable[[socket.socket], bool]] = {
    "select": ready_select,
    "poll": ready_poll,
}

if sys.platform == "linux":

    def ready_epoll(reader: socket.socket) -> bool:
        fd = reader.fileno()
        with select.epoll() as epoller:
            epoller.register(fd, select.EPOLLIN)
            ready = any(n == fd and mask & select.EPOLLIN
                        for n, mask in epoller.poll(1.0))
            epoller.unregister(fd)
        return ready

    READY["epoll"] = ready_epoll

if sys.platform == "darwin" or sys.platform.startswith("freebsd"):

    def ready_kqueue(reader: socket.socket) -> bool:
        fd = reader.fileno()
        with closing(select.kqueue()) as queue:
            change = select.kevent(fd, filter=select.KQ_FILTER_READ,
                                   flags=select.KQ_EV_ADD)
            events = queue.control([change], 1, 1.0)
            ready = any(e.ident == fd and e.filter == select.KQ_FILTER_READ
                        and not e.flags & select.KQ_EV_ERROR for e in events)
            remove = select.kevent(fd, filter=select.KQ_FILTER_READ,
                                   flags=select.KQ_EV_DELETE)
            queue.control([remove], 0, 0)
        return ready

    READY["kqueue"] = ready_kqueue


def probe(backend: str) -> None:
    if backend not in BACKENDS:
        raise ValueError("unknown backend")
    check = READY.get(backend)
    if check is None:
        print(f"{backend}: unavailable on {sys.platform}")
        return
    reader, writer = socket.socketpair()
    with reader, writer:
        reader.setblocking(False)
        writer.sendall(b"hi")  # Tiny, bounded fixture; writer is not a handler.
        ready = check(reader)
        if not ready:
            raise TimeoutError("fixture did not become readable")
        print(backend, "ready:", ready)
        print("received:", reader.recv(2).decode("ascii"))


if __name__ == "__main__":
    probe(sys.argv[1] if len(sys.argv) > 1 else "select")
