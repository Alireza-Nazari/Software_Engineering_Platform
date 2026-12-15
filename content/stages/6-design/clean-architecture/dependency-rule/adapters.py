"""Storage implementations depend on the core's vocabulary."""
import sqlite3

from core import Booking, BookingStore


class MemoryStore(BookingStore):
    def __init__(self) -> None:
        self.bookings: dict[str, Booking] = {}

    def put_if_absent(self, booking: Booking) -> bool:
        if booking.reference in self.bookings:
            return False
        self.bookings[booking.reference] = booking
        return True


class SqliteStore(BookingStore):
    def __init__(self, connection: sqlite3.Connection) -> None:
        self.connection = connection
        self.connection.execute(
            "CREATE TABLE IF NOT EXISTS bookings "
            "(reference TEXT PRIMARY KEY, seats INTEGER NOT NULL)"
        )

    def put_if_absent(self, booking: Booking) -> bool:
        with self.connection:
            cursor = self.connection.execute(
                "INSERT INTO bookings(reference, seats) VALUES (?, ?) "
                "ON CONFLICT(reference) DO NOTHING",
                (booking.reference, booking.seats),
            )
        return cursor.rowcount == 1
