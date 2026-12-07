"""A catalog repository and shared contract checks; Python 3.13, standard library only."""

import sqlite3
from contextlib import closing
from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class Book:
    book_id: int
    title: str
    author: str


class DuplicateBook(ValueError):
    """The catalog already contains this book ID."""


class BookRepository(Protocol):
    def add(self, book: Book) -> None:
        raise NotImplementedError

    def get(self, book_id: int) -> Book | None:
        raise NotImplementedError

    def by_author(self, author: str) -> list[Book]:
        raise NotImplementedError


class MemoryBooks:
    def __init__(self) -> None:
        self._books: dict[int, Book] = {}

    def add(self, book: Book) -> None:
        if book.book_id in self._books:
            raise DuplicateBook(book.book_id)
        self._books[book.book_id] = book

    def get(self, book_id: int) -> Book | None:
        return self._books.get(book_id)

    def by_author(self, author: str) -> list[Book]:
        return sorted(
            (book for book in self._books.values() if book.author == author),
            key=lambda book: book.book_id,
        )


class SQLiteBooks:
    def __init__(self, connection: sqlite3.Connection) -> None:
        self._connection = connection

    def add(self, book: Book) -> None:
        try:
            self._connection.execute(
                "INSERT INTO books (book_id, title, author) VALUES (?, ?, ?)",
                (book.book_id, book.title, book.author),
            )
        except sqlite3.IntegrityError as error:
            if error.sqlite_errorcode == sqlite3.SQLITE_CONSTRAINT_PRIMARYKEY:
                raise DuplicateBook(book.book_id) from error
            raise

    def get(self, book_id: int) -> Book | None:
        row = self._connection.execute(
            "SELECT book_id, title, author FROM books WHERE book_id = ?",
            (book_id,),
        ).fetchone()
        return None if row is None else Book(*row)

    def by_author(self, author: str) -> list[Book]:
        rows = self._connection.execute(
            "SELECT book_id, title, author FROM books "
            "WHERE author = ? ORDER BY book_id",
            (author,),
        ).fetchall()
        return [Book(*row) for row in rows]


def create_schema(connection: sqlite3.Connection) -> None:
    connection.execute(
        "CREATE TABLE books ("
        "book_id INTEGER PRIMARY KEY, "
        "title TEXT NOT NULL, "
        "author TEXT NOT NULL COLLATE BINARY)"
    )


def titles_by_author(repository: BookRepository, author: str) -> list[str]:
    return [book.title for book in repository.by_author(author)]


def check_contract(repository: BookRepository) -> None:
    """Run against a fresh repository; this check adds its own records."""
    assert repository.get(99) is None
    assert repository.by_author("Nobody") == []
    first = Book(10, "River Maps", "Mina")
    second = Book(20, "Night Trains", "Mina")
    quoted = Book(30, "Coastal Notes", "O'Neil")
    repository.add(second)
    repository.add(first)
    repository.add(quoted)
    repository.add(Book(40, "Lowercase", "mina"))
    assert repository.get(10) == first
    assert repository.by_author("Mina") == [first, second]
    assert repository.by_author("mina") == [Book(40, "Lowercase", "mina")]
    assert repository.by_author("MINA") == []
    assert repository.by_author("O'Neil") == [quoted]
    assert repository.by_author("' OR 1=1 --") == []
    result = repository.by_author("Mina")
    independent = repository.by_author("Mina")
    assert result is not independent
    result.clear()
    assert independent == [first, second]
    assert repository.by_author("Mina") == [first, second]
    for duplicate in (Book(10, "Replacement", "Someone else"), first):
        try:
            repository.add(duplicate)
        except DuplicateBook:
            pass
        else:
            raise AssertionError("duplicate ID was accepted")
        assert repository.get(10) == first
    assert titles_by_author(repository, "Mina") == ["River Maps", "Night Trains"]

    # These IDs expose sorting by their spelling instead of their numeric value.
    hundred = Book(100, "Hundred", "Numbers")
    two = Book(2, "Two", "Numbers")
    repository.add(hundred)
    repository.add(two)
    assert repository.by_author("Numbers") == [two, hundred]

    for book in (Book(1, "", ""), Book(2**63 - 1, "نقشه", "Zoë")):
        repository.add(book)
        assert repository.get(book.book_id) == book
        assert repository.by_author(book.author) == [book]

    spaced = Book(50, "River Maps", "Mina ")
    combining = Book(60, "Combining accent", "Zoe\u0308")
    repository.add(spaced)
    repository.add(combining)
    assert repository.by_author("Mina ") == [spaced]
    assert repository.by_author("Mina") == [first, second]
    assert repository.by_author("Zoe\u0308") == [combining]
    assert repository.by_author("Zoë") == [Book(2**63 - 1, "نقشه", "Zoë")]


def check_sqlite_errors() -> None:
    """Storage failures must not look like missing books or duplicate IDs."""
    connection = sqlite3.connect(":memory:", autocommit=False)
    connection.close()
    repository = SQLiteBooks(connection)
    try:
        repository.get(10)
    except sqlite3.ProgrammingError:
        pass
    else:
        raise AssertionError("closed-connection lookup did not report failure")
    try:
        repository.by_author("Mina")
    except sqlite3.ProgrammingError:
        pass
    else:
        raise AssertionError("closed-connection query did not report failure")

    with closing(sqlite3.connect(":memory:", autocommit=False)) as connection:
        create_schema(connection)
        # A separate database rule lets us test an unrelated constraint failure.
        connection.execute("CREATE UNIQUE INDEX unique_title ON books(title)")
        repository = SQLiteBooks(connection)
        repository.add(Book(10, "Same title", "Mina"))
        try:
            repository.add(Book(20, "Same title", "Mina"))
        except sqlite3.IntegrityError as error:
            assert error.sqlite_errorcode == sqlite3.SQLITE_CONSTRAINT_UNIQUE
        else:
            raise AssertionError("unrelated constraint failure was swallowed")


def import_books(
    connection: sqlite3.Connection, import_id: int, books: list[Book]
) -> None:
    """Own one transaction on a connection with autocommit=False and no pending work."""
    repository = SQLiteBooks(connection)
    # This context commits on success and rolls back on error; it does not close.
    with connection:
        connection.execute(
            "INSERT INTO import_runs (import_id, book_count) VALUES (?, ?)",
            (import_id, len(books)),
        )
        for book in books:
            repository.add(book)


def check_import_transaction() -> None:
    with closing(sqlite3.connect(":memory:", autocommit=False)) as connection:
        create_schema(connection)
        connection.execute(
            "CREATE TABLE import_runs "
            "(import_id INTEGER PRIMARY KEY, book_count INTEGER NOT NULL)"
        )
        repository = SQLiteBooks(connection)
        original = Book(10, "Original", "Mina")
        repository.add(original)
        connection.commit()
        first = Book(20, "Imported first", "Mina")
        second = Book(30, "Imported second", "Mina")

        try:
            import_books(connection, 1, [first, Book(10, "Conflict", "Mina")])
        except DuplicateBook:
            pass
        else:
            raise AssertionError("import should fail on its second book")
        assert repository.get(20) is None
        assert repository.get(10) == original
        assert connection.execute("SELECT count(*) FROM import_runs").fetchone() == (0,)

        import_books(connection, 2, [first, second])
        connection.rollback()  # A later rollback must not undo the committed import.
        assert repository.get(20) == first
        assert repository.get(30) == second
        assert connection.execute(
            "SELECT import_id, book_count FROM import_runs"
        ).fetchall() == [(2, 2)]


def main() -> None:
    check_contract(MemoryBooks())
    print("memory: contract passed")
    with closing(sqlite3.connect(":memory:", autocommit=False)) as connection:
        create_schema(connection)
        connection.commit()
        repository = SQLiteBooks(connection)
        check_contract(repository)
        print("sqlite: contract passed")
        connection.rollback()
        assert connection.execute("SELECT count(*) FROM books").fetchone() == (0,)
        print("sqlite: caller rollback removed pending books")
    check_sqlite_errors()
    print("sqlite: storage failures remain errors")
    check_import_transaction()
    print("sqlite: import rollback and commit passed")


if __name__ == "__main__":
    main()
