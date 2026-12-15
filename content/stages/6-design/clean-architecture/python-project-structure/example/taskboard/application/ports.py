from typing import Protocol

from taskboard.domain.task import Task


class TaskStore(Protocol):
    def add(self, task: Task) -> None:
        """Store a valid task or raise an error."""
