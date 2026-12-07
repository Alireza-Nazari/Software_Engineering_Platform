"""Check worker cleanup using connected local sockets, without an acceptor."""

import socket
import threading
import time
from queue import SimpleQueue

from demo_threaded import receive_exact
from threaded_server import worker


def main() -> None:
    slots = threading.BoundedSemaphore(1)
    reports: SimpleQueue[str] = SimpleQueue()
    cases = [("unknown", b"NOPE", "invalid"),
             ("truncated", b"PI", "invalid"),
             ("silent", b"", "timeout"),
             ("healthy", b"PING", "ok")]
    for label, request, expected in cases:
        client, server = socket.socketpair()
        with client:
            client.settimeout(3)
            assert slots.acquire(blocking=False), "previous worker leaked capacity"
            thread = threading.Thread(
                target=worker,
                args=(server, slots, reports, time.monotonic() + 1),
                daemon=False,
            )
            try:
                thread.start()
            except BaseException:
                try:
                    server.close()
                finally:
                    slots.release()
                raise
            try:
                assert receive_exact(client, 6) == b"READY\n"
                if request:
                    client.sendall(request)
                if label == "truncated":
                    client.shutdown(socket.SHUT_WR)  # End sending, keep receiving.
                if label == "healthy":
                    assert receive_exact(client, 5) == b"PONG\n"
                assert client.recv(1) == b""
            finally:
                thread.join(timeout=3)
                assert not thread.is_alive(), "worker did not drain"
            assert reports.get(timeout=1) == expected
            assert server.fileno() == -1, "worker leaked its socket"
            assert slots.acquire(blocking=False), "worker leaked its permit"
            slots.release()
            print(f"{label}: {expected}; socket closed; permit returned")


if __name__ == "__main__":
    main()
