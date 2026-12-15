import sqlite3
from collections.abc import Callable
from typing import Protocol

class StorageUnavailable(Exception):
    """Storage could not confirm an outcome; this does not promise no effect."""

class ReservationStore(Protocol):
    def claim(self, book: str, member: str) -> bool:
        """Accept exact nonblank IDs. True records; False preserves an owner.

        Raise StorageUnavailable if an outcome cannot be confirmed.
        The demo guarantees sequential calls only, not persistence on restart.
        """
        raise NotImplementedError

class ReserveBook:
    def __init__(self, store: ReservationStore) -> None:
        self.store = store

    def execute(self, book: str, member: str) -> str:
        if not book.strip() or not member.strip():
            raise ValueError("book and member are required")
        return "reserved" if self.store.claim(book, member) else "unavailable"

class MemoryReservations:
    def __init__(self) -> None:
        self.claims: dict[str, str] = {}

    def claim(self, book: str, member: str) -> bool:
        if book in self.claims:
            return False
        self.claims[book] = member
        return True

class SQLiteReservations:
    def __init__(self, connection: sqlite3.Connection) -> None:
        self.connection = connection
        with connection:
            connection.execute(
                "CREATE TABLE reservations ("
                "book_id TEXT PRIMARY KEY NOT NULL, member_id TEXT NOT NULL)"
            )

    def claim(self, book: str, member: str) -> bool:
        try:
            with self.connection:
                cursor = self.connection.execute(
                    "INSERT INTO reservations (book_id, member_id) VALUES (?, ?) "
                    "ON CONFLICT(book_id) DO NOTHING",
                    (book, member),
                )
            return cursor.rowcount == 1
        except sqlite3.Error as error:
            raise StorageUnavailable("reservation storage failed") from error

def command(line: str, service: ReserveBook) -> str:
    fields = line.split()
    if len(fields) != 2:
        return "usage: BOOK MEMBER"
    try:
        return service.execute(fields[0], fields[1])
    except StorageUnavailable:
        return "storage error"

def check_contract(
    store: ReservationStore, read_owner: Callable[[str], str | None]
) -> None:
    """Run against a fresh store; inspect effects independently of results."""
    assert read_owner("CHECK") is None
    assert store.claim("CHECK", "M1") is True
    assert read_owner("CHECK") == "M1"
    assert store.claim("CHECK", "M2") is False
    assert read_owner("CHECK") == "M1"
    assert store.claim("CHECK", "M1") is False
    assert read_owner("CHECK") == "M1"
    assert store.claim("OTHER", "M2") is True
    assert read_owner("OTHER") == "M2"
    assert read_owner("CHECK") == "M1"
    for book in ["check", " CHECK "]:
        assert store.claim(book, " M3 ") is True
        assert read_owner(book) == " M3 "
    assert read_owner("CHECK") == "M1"

def main() -> None:
    connection = sqlite3.connect(":memory:", autocommit=False)
    try:
        memory = MemoryReservations()
        database = SQLiteReservations(connection)

        def database_owner(book: str) -> str | None:
            row = connection.execute(
                "SELECT member_id FROM reservations WHERE book_id = ?", (book,)
            ).fetchone()
            return str(row[0]) if row is not None else None

        check_contract(memory, memory.claims.get)
        check_contract(database, database_owner)
        stores: list[ReservationStore] = [memory, database]
        for store in stores:
            service = ReserveBook(store)
            print(type(store).__name__)
            print(command("B7 M2", service))
            print(command("B7 M9", service))
            print(command("B7", service))
        print("contracts passed; first owners preserved")
    finally:
        connection.close()

if __name__ == "__main__":
    main()
