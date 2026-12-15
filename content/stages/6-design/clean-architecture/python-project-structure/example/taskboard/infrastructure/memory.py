from taskboard.domain.task import Task


class MemoryTaskStore:
    def __init__(self) -> None:
        self._tasks: list[Task] = []

    def add(self, task: Task) -> None:
        self._tasks.append(task)

    def snapshot(self) -> tuple[Task, ...]:
        return tuple(self._tasks)
