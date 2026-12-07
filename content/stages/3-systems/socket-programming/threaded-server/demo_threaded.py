"""Run from this directory: python3 -B demo_threaded.py."""

import socket
import threading
from contextlib import ExitStack
from queue import SimpleQueue

from threaded_server import serve


def receive_exact(conn: socket.socket, size: int) -> bytes:
    result = bytearray()
    while len(result) < size:
        chunk = conn.recv(size - len(result))
        if not chunk:
            raise EOFError("reply ended early")
        result.extend(chunk)
    return bytes(result)


def main() -> None:
    stop = threading.Event()
    reports: SimpleQueue[str] = SimpleQueue()
    failures: SimpleQueue[BaseException] = SimpleQueue()
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen(8)
        address = listener.getsockname()

        def run_server() -> None:
            try:
                serve(listener, stop, reports)
            except BaseException as error:
                failures.put(error)

        acceptor = threading.Thread(target=run_server, daemon=False)
        acceptor.start()
        try:
            with ExitStack() as clients:
                idle = clients.enter_context(socket.create_connection(address, timeout=3))
                assert receive_exact(idle, 6) == b"READY\n"
                fast = clients.enter_context(socket.create_connection(address, timeout=3))
                assert receive_exact(fast, 6) == b"READY\n"
                print("two clients admitted")

                with socket.create_connection(address, timeout=3) as extra:
                    try:
                        assert extra.recv(1) == b""
                    except ConnectionResetError:
                        pass  # Both EOF and reset are valid rejection outcomes.
                print("third client: rejected")

                fast.sendall(b"PI")
                fast.sendall(b"NG")
                assert receive_exact(fast, 5) == b"PONG\n"
                print("fast client: PONG while first client is idle")

                idle.sendall(b"PING")
                assert receive_exact(idle, 5) == b"PONG\n"
                print("first client: PONG")
        finally:
            stop.set()
            acceptor.join(timeout=7)
            assert not acceptor.is_alive(), "server did not stop"
        if not failures.empty():
            raise failures.get()
    outcomes = sorted(reports.get(timeout=1) for _ in range(3))
    assert outcomes == ["ok", "ok", "rejected"]
    print("outcomes:", ", ".join(outcomes))
    print("all workers joined")


if __name__ == "__main__":
    main()
