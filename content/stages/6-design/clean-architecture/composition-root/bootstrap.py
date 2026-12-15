"""Composition and resource ownership for one CLI invocation."""
import sqlite3
from collections.abc import Iterator
from contextlib import closing, contextmanager
from dataclasses import dataclass

from adapters import MemoryTasks, SqliteTasks
from core import AddTask


@dataclass(frozen=True)
class Settings:
    backend: str = "sqlite"
    database: str = ":memory:"


@contextmanager
def application(settings: Settings) -> Iterator[AddTask]:
    if settings.backend == "memory":
        yield AddTask(MemoryTasks())
    elif settings.backend == "sqlite":
        with closing(sqlite3.connect(settings.database, autocommit=False)) as connection:
            yield AddTask(SqliteTasks(connection))
    else:
        raise ValueError("unknown backend")
