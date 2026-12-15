"""Application policy and its storage contract; no adapter imports."""
from typing import Protocol


class TaskStore(Protocol):
    def save(self, title: str) -> None:
        raise NotImplementedError


class AddTask:
    def __init__(self, store: TaskStore) -> None:
        self.store = store

    def execute(self, title: str) -> str:
        cleaned = title.strip()
        if not cleaned:
            raise ValueError("task title must not be blank")
        self.store.save(cleaned)
        return cleaned
