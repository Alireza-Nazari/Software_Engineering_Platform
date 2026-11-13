"""Log what two selector backends hand to the kernel on each wait (native Python)."""

import select
import selectors
import socket
import sys
from typing import Any


class LoggedKqueue:
    """Forward to a real kqueue, printing each control() call."""

    def __init__(self, real: Any) -> None:
        self.real = real

    def control(self, changes: Any, max_events: int, timeout: Any) -> Any:
        print(f"  kevent: {len(changes or [])} changes in, wait up to {timeout}s")
        return self.real.control(changes, max_events, timeout)

    def close(self) -> None:
        self.real.close()


def logged_select(r: list[Any], w: list[Any], x: list[Any], t: Any) -> Any:
    print(f"  select: {len(r)} read fds passed in, wait up to {t}s")
    return select.select(r, w, x, t)


def run(selector: selectors.BaseSelector) -> None:
    pairs = [socket.socketpair() for _ in range(3)]
    for reader, _ in pairs:
        reader.setblocking(False)
        selector.register(reader, selectors.EVENT_READ)
    for _ in range(2):
        pairs[1][1].send(b"x")
        print("  ready:", len(selector.select(1)), "of 3")
        pairs[1][0].recv(1)
    for reader, writer in pairs:
        selector.unregister(reader)
        reader.close()
        writer.close()
    selector.close()


if sys.platform == "darwin":
    print(f"{selectors.DefaultSelector.__name__}:")
    kq = selectors.DefaultSelector()
    kq._selector = LoggedKqueue(kq._selector)  # type: ignore[attr-defined]
    run(kq)
print("SelectSelector:")
sel = selectors.SelectSelector()
sel._select = logged_select  # type: ignore[attr-defined]
run(sel)
