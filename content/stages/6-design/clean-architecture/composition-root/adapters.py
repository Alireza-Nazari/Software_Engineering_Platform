"""Storage implementations for the task application."""
import sqlite3


class MemoryTasks:
    def __init__(self) -> None:
        self.titles: list[str] = []

    def save(self, title: str) -> None:
        self.titles.append(title)


class SqliteTasks:
    def __init__(self, connection: sqlite3.Connection) -> None:
        self.connection = connection
        # Demo setup only; a deployed application uses managed schema changes.
        with connection:
            connection.execute("CREATE TABLE IF NOT EXISTS tasks (title TEXT NOT NULL)")

    def save(self, title: str) -> None:
        with self.connection:
            self.connection.execute("INSERT INTO tasks (title) VALUES (?)", (title,))
