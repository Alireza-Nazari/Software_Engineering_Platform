"""A small job board with an explicit concurrency contract (Python 3.13)."""

from collections import deque
from threading import Lock


class JobBoard:
    """Store plain string jobs in accepted order.

    Thread safety: construct before sharing with threads in one process.
    add(), take(), snapshot(), and close() may overlap without caller locks.
    Each is atomic relative to the other listed methods; a sequence
    of calls is not. Concurrent additions are ordered by lock acquisition.
    add() accepts only values whose exact type is str; otherwise TypeError.
    Once closed, add() raises RuntimeError before checking the input type.
    snapshot() returns an immutable tuple of immutable strings, not a view.
    Calls may wait for the internal lock; no timeout or waiter order is promised.
    take() never waits for a job: it returns None when empty.
    close() is idempotent and rejects later additions with RuntimeError;
    already accepted jobs remain available to take().
    Methods invoke no callbacks. Reentry while holding the internal lock
    is unsupported. Do not access private fields or use this as an async
    primitive or a queue between processes.
    """

    def __init__(self) -> None:
        # This one lock guards both _jobs and _closed after construction.
        self._lock = Lock()
        self._jobs: deque[str] = deque()
        self._closed = False

    def add(self, job: str) -> None:
        """Append a plain str; reject closure or invalid types without adding."""
        with self._lock:
            if self._closed:
                raise RuntimeError("board is closed")
            if type(job) is not str:
                raise TypeError("job must be a plain str")
            self._jobs.append(job)

    def take(self) -> str | None:
        """Atomically remove the oldest job, or return None if empty."""
        with self._lock:
            if not self._jobs:
                return None
            return self._jobs.popleft()

    def snapshot(self) -> tuple[str, ...]:
        """Capture the pending jobs during this call; reserve none of them."""
        with self._lock:
            return tuple(self._jobs)

    def close(self) -> None:
        """Stop accepting jobs; repeated calls have the same effect."""
        with self._lock:
            self._closed = True


if __name__ == "__main__":
    board = JobBoard()
    board.add("invoice")
    saved = board.snapshot()
    print(board.take())
    print(saved, board.snapshot())
