"""Bounded line intake from two local streams, without threads or a listener."""

from contextlib import ExitStack
from dataclasses import dataclass, field
import selectors
import socket
import time

LIMIT = 16  # Maximum bytes before the newline in this teaching protocol.


@dataclass
class Connection:
    name: str
    pending: bytearray = field(default_factory=bytearray)


def consume(state: Connection, chunk: bytes) -> list[str]:
    state.pending.extend(chunk)
    lines: list[str] = []
    while b"\n" in state.pending:
        end = state.pending.index(b"\n")
        if end > LIMIT:
            raise ValueError("line too long")
        lines.append(bytes(state.pending[:end]).decode("ascii"))
        del state.pending[:end + 1]
    if len(state.pending) > LIMIT:
        raise ValueError("line too long")
    return lines


def main() -> None:
    messages: list[str] = []
    with ExitStack() as resources:
        selector = resources.enter_context(selectors.DefaultSelector())
        writers: dict[str, socket.socket] = {}
        for name in ("slow", "fast"):
            reader, writer = socket.socketpair()
            resources.enter_context(reader)
            resources.enter_context(writer)
            reader.setblocking(False)
            selector.register(reader, selectors.EVENT_READ, Connection(name))
            writers[name] = writer
        writers["slow"].sendall(b"hel")
        writers["fast"].sendall(b"ok\n")
        writers["fast"].shutdown(socket.SHUT_WR)
        released = False
        deadline = time.monotonic() + 2.0
        try:
            while selector.get_map():
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    raise TimeoutError("fixture deadline exceeded")
                for key, mask in selector.select(remaining):
                    source = key.fileobj
                    state = key.data
                    assert isinstance(source, socket.socket)
                    reader = source
                    assert isinstance(state, Connection)
                    if not mask & selectors.EVENT_READ:
                        continue
                    try:
                        chunk = reader.recv(4)  # One bounded read per turn.
                    except BlockingIOError:
                        continue
                    if not chunk:
                        if state.pending:
                            raise ValueError("EOF inside a line")
                        selector.unregister(reader)
                        reader.close()
                        continue
                    for line in consume(state, chunk):
                        messages.append(f"{state.name}: {line}")
                        if state.name == "fast" and not released:
                            writers["slow"].sendall(b"lo\n")
                            writers["slow"].shutdown(socket.SHUT_WR)
                            released = True
        finally:
            for key in list(selector.get_map().values()):
                selector.unregister(key.fileobj)
        print("\n".join(messages))
        print("registrations:", len(selector.get_map()))


if __name__ == "__main__":
    main()
