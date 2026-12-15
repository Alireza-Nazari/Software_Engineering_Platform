"""A read-only repository boundary, verified against memory and SQLite.

Requires Python 3.12+; checked on CPython 3.13.1 / SQLite 3.45.3.
Run without optimization: python3 -B repository_demo.py
"""

import sqlite3
from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class Book:
    book_id: str
    title: str
    available: bool


class BookRepository(Protocol):
    def get(self, book_id: str) -> Book | None:
        """Return the matching book, or None when the ID is absent."""
        raise NotImplementedError


class MemoryBooks:
    def __init__(self, books: list[Book]) -> None:
        self._books = {book.book_id: book for book in books}

    def get(self, book_id: str) -> Book | None:
        return self._books.get(book_id)


class SqliteBooks:
    def __init__(self, connection: sqlite3.Connection) -> None:
        self._connection = connection

    def get(self, book_id: str) -> Book | None:
        row = self._connection.execute(
            "SELECT book_id, title, available FROM books WHERE book_id = ?",
            (book_id,),
        ).fetchone()
        if row is None:
            return None
        return Book(book_id=str(row[0]), title=str(row[1]), available=bool(row[2]))


def availability_message(book_id: str, books: BookRepository) -> str:
    book = books.get(book_id)
    if book is None:
        return "Unknown book"
    if not book.available:
        return "On loan"
    return f"Ready: {book.title}"


def check_contract(books: BookRepository) -> None:
    # Both implementations start with the same two known books.
    for expected in (Book("BK1", "Dune", True), Book("BK2", "Emma", False)):
        found = books.get(expected.book_id)
        assert found == expected
        assert found is not None
        assert found.available is expected.available
        assert books.get(expected.book_id) == expected
    assert books.get("missing") is None
    assert books.get("bk1") is None
    assert books.get("BK1 ") is None
    assert books.get("BK1' OR '1'='1") is None


def main() -> None:
    seed = [Book("BK1", "Dune", True), Book("BK2", "Emma", False)]
    memory = MemoryBooks(seed)
    connection = sqlite3.connect(":memory:", autocommit=False)
    try:
        connection.execute(
            "CREATE TABLE books (book_id TEXT PRIMARY KEY NOT NULL, "
            "title TEXT NOT NULL, "
            "available INTEGER NOT NULL CHECK (available IN (0, 1)))"
        )
        connection.executemany(
            "INSERT INTO books VALUES (?, ?, ?)",
            [(book.book_id, book.title, int(book.available)) for book in seed],
        )
        connection.commit()
        implementations: list[tuple[str, BookRepository]] = [
            ("memory", memory),
            ("sqlite", SqliteBooks(connection)),
        ]
        for name, books in implementations:
            check_contract(books)
            messages = [
                availability_message(book_id, books)
                for book_id in ("BK1", "BK2", "missing")
            ]
            assert messages == ["Ready: Dune", "On loan", "Unknown book"]
            for message in messages:
                print(f"{name}: {message}")
        print("Shared contract and decision checks: memory and SQLite passed")
    finally:
        connection.close()


if __name__ == "__main__":
    main()
