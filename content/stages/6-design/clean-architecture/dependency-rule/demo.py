"""Run from this directory with python3 -B demo.py."""
import sqlite3

from adapters import MemoryStore, SqliteStore
from core import BookingStore, book


def demonstrate(label: str, store: BookingStore) -> None:
    print(label, book("R1", 2, store), book("R1", 3, store))
    try:
        book("R2", 5, store)
    except ValueError as error:
        print(label, str(error))


def main() -> None:
    demonstrate("memory:", MemoryStore())
    connection = sqlite3.connect(":memory:")
    try:
        demonstrate("sqlite:", SqliteStore(connection))
        print("rows:", connection.execute(
            "SELECT reference, seats FROM bookings ORDER BY reference"
        ).fetchall())
    finally:
        connection.close()


if __name__ == "__main__":
    main()
