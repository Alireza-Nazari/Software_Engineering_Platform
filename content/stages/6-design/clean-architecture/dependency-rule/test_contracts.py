"""Run with python3 -B -m unittest -q test_contracts; no database file needed."""
import sqlite3
import unittest

from adapters import MemoryStore, SqliteStore
from check_dependencies import ALLOWED, violations
from core import Booking, BookingStore, book


class RecordingStore:
    def __init__(self, result: bool) -> None:
        self.result = result
        self.calls: list[Booking] = []

    def put_if_absent(self, booking: Booking) -> bool:
        self.calls.append(booking)
        return self.result


class PolicyTests(unittest.TestCase):
    def test_valid_limits_call_supplied_store_once(self) -> None:
        for seats in (1, 4):
            store = RecordingStore(True)
            self.assertEqual(book("R1", seats, store), "booked")
            self.assertEqual(store.calls, [Booking("R1", seats)])

    def test_invalid_input_never_reaches_store(self) -> None:
        store = RecordingStore(True)
        for reference, seats in (("R1", 0), ("R1", -1), ("R1", 5), ("", 2), ("  ", 2)):
            with self.subTest(reference=reference, seats=seats):
                with self.assertRaises(ValueError):
                    book(reference, seats, store)
        self.assertEqual(store.calls, [])

    def test_false_is_reported_as_duplicate(self) -> None:
        store = RecordingStore(False)
        self.assertEqual(book("R1", 3, store), "duplicate")
        self.assertEqual(store.calls, [Booking("R1", 3)])


class AdapterContractTests(unittest.TestCase):
    def setUp(self) -> None:
        self.connection = sqlite3.connect(":memory:")
        self.addCleanup(self.connection.close)
        self.memory = MemoryStore()
        self.sqlite = SqliteStore(self.connection)
        self.stores: tuple[BookingStore, ...] = (self.memory, self.sqlite)

    def assert_contents(self, expected: dict[str, Booking]) -> None:
        self.assertEqual(self.memory.bookings, expected)
        rows = self.connection.execute(
            "SELECT reference, seats FROM bookings ORDER BY reference"
        ).fetchall()
        self.assertEqual(rows, sorted((b.reference, b.seats) for b in expected.values()))

    def test_new_references_are_stored(self) -> None:
        bookings = [Booking("R1", 1), Booking("R2", 4)]
        for store in self.stores:
            for booking in bookings:
                self.assertIs(store.put_if_absent(booking), True)
        self.assert_contents({b.reference: b for b in bookings})

    def test_duplicates_preserve_original_and_other_records(self) -> None:
        for store in self.stores:
            self.assertIs(store.put_if_absent(Booking("R1", 2)), True)
            self.assertIs(store.put_if_absent(Booking("R2", 3)), True)
            for seats in (2, 4, 1):
                self.assertIs(store.put_if_absent(Booking("R1", seats)), False)
        self.assert_contents({"R1": Booking("R1", 2), "R2": Booking("R2", 3)})

    def test_sql_like_reference_is_data(self) -> None:
        booking = Booking("R'); DROP TABLE bookings; --", 2)
        for store in self.stores:
            self.assertIs(store.put_if_absent(booking), True)
        self.assert_contents({booking.reference: booking})

    def test_database_failure_is_not_reported_as_duplicate(self) -> None:
        self.connection.close()
        with self.assertRaises(sqlite3.ProgrammingError):
            book("R1", 2, self.sqlite)


class ImportGuardTests(unittest.TestCase):
    def test_forbidden_imports_are_found_without_running_them(self) -> None:
        for source in (
            "from adapters import SqliteStore\n",
            "def late():\n    import adapters\n",
            "from typing import TYPE_CHECKING\nif TYPE_CHECKING:\n    import adapters\n",
        ):
            self.assertEqual(violations(source, ALLOWED["core"]), ["adapters"])

    def test_relative_imports_are_rejected_in_this_flat_example(self) -> None:
        self.assertEqual(violations("from . import adapters\n", ALLOWED["core"]), ["<relative>"])


if __name__ == "__main__":
    unittest.main()
