"""A bounded thread-per-connection lab for CPython 3.13."""

import socket
import threading
import time
from math import isfinite
from queue import SimpleQueue


def remaining(deadline: float) -> float:
    seconds = deadline - time.monotonic()
    if seconds <= 0:
        raise TimeoutError("exchange deadline expired")
    return seconds


def exchange(conn: socket.socket, deadline: float) -> None:
    """Send a greeting, read one four-byte command, send one reply."""
    conn.settimeout(remaining(deadline))
    conn.sendall(b"READY\n")
    request = bytearray()
    while len(request) < 4:
        conn.settimeout(remaining(deadline))
        chunk = conn.recv(4 - len(request))
        if not chunk:
            raise ValueError("EOF before a complete command")
        request.extend(chunk)
    if request != b"PING":
        raise ValueError("unknown command")
    conn.settimeout(remaining(deadline))
    conn.sendall(b"PONG\n")


def worker(
    conn: socket.socket,
    slots: threading.BoundedSemaphore,
    reports: SimpleQueue[str],
    deadline: float,
) -> None:
    outcome = "failed"
    try:
        # Ownership transferred here: this worker closes this connection.
        with conn:
            exchange(conn, deadline)
        outcome = "ok"
    except TimeoutError:
        outcome = "timeout"
    except ValueError:
        outcome = "invalid"
    except OSError:
        outcome = "disconnected"
    finally:
        slots.release()
        reports.put(outcome)


def serve(
    listener: socket.socket,
    stop: threading.Event,
    reports: SimpleQueue[str],
    max_clients: int = 2,
    budget: float = 5.0,
) -> None:
    """Own the listener; stop admitting clients, then join all workers."""
    workers: list[threading.Thread] = []
    try:
        with listener:
            if max_clients < 1 or not isfinite(budget) or budget <= 0:
                raise ValueError("capacity must be positive; budget finite and positive")
            slots = threading.BoundedSemaphore(max_clients)
            listener.settimeout(0.1)
            while not stop.is_set():
                # Only this acceptor edits the registry. Retire finished threads.
                active: list[threading.Thread] = []
                for thread in workers:
                    if thread.is_alive():
                        active.append(thread)
                    else:
                        thread.join()
                workers = active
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
                        args=(conn, slots, reports, time.monotonic() + budget),
                        daemon=False,
                    )
                    thread.start()
                except BaseException:
                    # The handoff failed; the acceptor still owns both resources.
                    try:
                        conn.close()
                    finally:
                        slots.release()
                    raise
                workers.append(thread)
    finally:
        for thread in workers:
            thread.join()
