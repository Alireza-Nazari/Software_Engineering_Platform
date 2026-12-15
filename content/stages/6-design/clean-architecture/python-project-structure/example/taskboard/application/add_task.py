from taskboard.application.ports import TaskStore
from taskboard.domain.task import Task


class AddTask:
    def __init__(self, store: TaskStore) -> None:
        self._store = store

    def execute(self, raw_title: str) -> Task:
        task = Task(raw_title)
        self._store.add(task)
        return task
