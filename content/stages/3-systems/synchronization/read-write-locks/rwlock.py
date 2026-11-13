"""Teaching read-write lock: writer preference, no recursive acquisition."""

from collections.abc import Iterator
from contextlib import contextmanager
from threading import Condition, Lock


class RWLock:
    def __init__(self) -> None:
        self._changed = Condition(Lock())
        self._readers = 0
        self._writer = False
        self._waiting_writers = 0

    @contextmanager
    def read(self) -> Iterator[None]:
        with self._changed:
            while self._writer or self._waiting_writers > 0:
                self._changed.wait()
            self._readers += 1
        try:
            yield
        finally:
            with self._changed:
                self._readers -= 1
                if self._readers == 0:
                    self._changed.notify_all()

    @contextmanager
    def write(self) -> Iterator[None]:
        with self._changed:
            self._waiting_writers += 1
            try:
                while self._writer or self._readers > 0:
                    self._changed.wait()
                self._writer = True
            finally:
                self._waiting_writers -= 1
                # Recheck eligibility even if waiting ended with an exception.
                self._changed.notify_all()
        try:
            yield
        finally:
            with self._changed:
                self._writer = False
                self._changed.notify_all()
