"""Teaching lock: writer preference, no recursion, upgrades, or timeouts."""

from collections.abc import Iterator
from contextlib import contextmanager
from threading import Condition, Lock


class RWLock:
    def __init__(self) -> None:
        self._condition = Condition(Lock())
        self._readers = 0
        self._writer = False
        self._waiting_writers = 0

    @contextmanager
    def read(self) -> Iterator[None]:
        with self._condition:
            while self._writer or self._waiting_writers > 0:
                self._condition.wait()
            self._readers += 1
        try:
            yield
        finally:
            with self._condition:
                self._readers -= 1
                if self._readers == 0:
                    self._condition.notify_all()

    @contextmanager
    def write(self) -> Iterator[None]:
        with self._condition:
            self._waiting_writers += 1
            try:
                while self._writer or self._readers > 0:
                    self._condition.wait()
            except BaseException:
                # An interrupted wait may reopen admission for readers.
                self._waiting_writers -= 1
                self._condition.notify_all()
                raise
            self._waiting_writers -= 1
            self._writer = True
        try:
            yield
        finally:
            with self._condition:
                self._writer = False
                self._condition.notify_all()


if __name__ == "__main__":
    gate = RWLock()
    with gate.read():
        print("read admitted")
    with gate.write():
        print("write admitted")
