"""Compare a join in the accept loop with serve(); --observe also runs lsof."""

import argparse
import socket
import subprocess
import threading
import time
from collections.abc import Callable
from contextlib import ExitStack
from queue import SimpleQueue

from demo_threaded import receive_exact
from threaded_server import serve, worker


class LoggedListener(socket.socket):
    """Optional diagnostic: count all live Python threads at each accept."""

    def accept(self) -> tuple[socket.socket, tuple[str, int]]:
        conn, address = super().accept()
        print(f"accepted: active_threads={threading.active_count()}", flush=True)
        return conn, address


def serve_buggy(
    listener: socket.socket, stop: threading.Event, reports: SimpleQueue[str],
) -> None:
    slots = threading.BoundedSemaphore(2)
    with listener:
        listener.settimeout(0.1)
        while not stop.is_set():
            try:
                conn, _address = listener.accept()
            except TimeoutError:
                continue
            if stop.is_set():
                conn.close()
                break
            if not slots.acquire(blocking=False):
                conn.close()
                reports.put("rejected")
                continue
            try:
                thread = threading.Thread(
                    target=worker,
                    args=(conn, slots, reports, time.monotonic() + 2),
                    daemon=False,
                )
                thread.start()
            except BaseException:
                try:
                    conn.close()
                finally:
                    slots.release()
                raise
            thread.join()  # BUG: the acceptor cannot accept B while A waits.


def run_case(
    accept: Callable[[socket.socket, threading.Event, SimpleQueue[str]], None],
    buggy: bool,
    observe: bool = False,
) -> None:
    stop = threading.Event()
    reports: SimpleQueue[str] = SimpleQueue()
    failures: SimpleQueue[BaseException] = SimpleQueue()
    listener_type = LoggedListener if observe else socket.socket
    with listener_type(socket.AF_INET, socket.SOCK_STREAM) as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen(8)
        address = listener.getsockname()

        def run_server() -> None:
            try:
                accept(listener, stop, reports)
            except BaseException as error:
                failures.put(error)

        acceptor = threading.Thread(target=run_server, daemon=False)
        acceptor.start()
        try:
            with ExitStack() as clients:
                idle = clients.enter_context(socket.create_connection(address, timeout=3))
                assert receive_exact(idle, 6) == b"READY\n"
                fast = clients.enter_context(socket.create_connection(address, timeout=1))
                if buggy:
                    # Capture B in the kernel queue before waiting for its greeting.
                    if observe:
                        command = ["lsof", "-nP", f"-iTCP:{address[1]}", "-sTCP:ESTABLISHED"]
                        print("$", " ".join(command), flush=True)
                        subprocess.run(command, check=True, timeout=0.5)
                    try:
                        receive_exact(fast, 6)
                    except TimeoutError:  # socket.timeout is an alias in Python 3.13.
                        print("B: no READY, acceptor stuck in join")
                    else:
                        raise AssertionError("bug did not block B's greeting")
                else:
                    assert receive_exact(fast, 6) == b"READY\n"
                    fast.sendall(b"PING")
                    assert receive_exact(fast, 5) == b"PONG\n"
                    print("B: READY and PONG while A is silent")
                # Stop admission before releasing A, so the buggy loop never accepts B.
                stop.set()
                idle.sendall(b"PING")
                assert receive_exact(idle, 5) == b"PONG\n"
        finally:
            stop.set()
            acceptor.join(timeout=7)
            assert not acceptor.is_alive(), "acceptor or worker did not stop"
        if not failures.empty():
            raise failures.get()
    expected = ["ok"] if buggy else ["ok", "ok"]
    assert sorted(reports.get(timeout=1) for _ in expected) == expected
    assert reports.empty()
    assert listener.fileno() == -1


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--observe", action="store_true", help="log threads and run lsof")
    args = parser.parse_args()
    run_case(serve_buggy, buggy=True, observe=args.observe)
    run_case(serve, buggy=False, observe=args.observe)


if __name__ == "__main__":
    main()
