"""Behavioral checks for the lesson; run with unittest discovery."""

import sqlite3
import unittest

from reservation_demo import (
    MemoryReservations,
    ReserveBook,
    SQLiteReservations,
    StorageUnavailable,
    check_contract,
    command,
)


class RecordingStore:
    def __init__(self, result: bool) -> None:
        self.result = result
        self.calls: list[tuple[str, str]] = []

    def claim(self, book: str, member: str) -> bool:
        self.calls.append((book, member))
        return self.result


class UseCaseTests(unittest.TestCase):
    def test_validation_prevents_storage_calls(self) -> None:
        store = RecordingStore(True)
        service = ReserveBook(store)
        for book, member in [("", "M2"), ("B7", ""), ("\t", "M2"), ("B7", "\n")]:
            with self.subTest(book=book, member=member):
                with self.assertRaises(ValueError):
                    service.execute(book, member)
        self.assertEqual(store.calls, [])

    def test_supplied_outcome_and_exact_values(self) -> None:
        for result, outcome in [(True, "reserved"), (False, "unavailable")]:
            with self.subTest(result=result):
                store = RecordingStore(result)
                self.assertEqual(ReserveBook(store).execute(" b7 ", " m2 "), outcome)
                self.assertEqual(store.calls, [(" b7 ", " m2 ")])

    def test_application_failure_reaches_caller(self) -> None:
        failure = StorageUnavailable("controlled failure")

        class FailingStore:
            def claim(self, book: str, member: str) -> bool:
                raise failure

        service = ReserveBook(FailingStore())
        with self.assertRaises(StorageUnavailable) as caught:
            service.execute("B7", "M2")
        self.assertIs(caught.exception, failure)
        self.assertEqual(command("B7 M2", service), "storage error")

    def test_command_syntax_stops_before_use_case(self) -> None:
        store = RecordingStore(True)
        for line in ["", "B7", "B7 M2 extra"]:
            self.assertEqual(command(line, ReserveBook(store)), "usage: BOOK MEMBER")
        self.assertEqual(store.calls, [])

    def test_use_cases_share_injected_state(self) -> None:
        store = MemoryReservations()
        self.assertEqual(ReserveBook(store).execute("B7", "M2"), "reserved")
        self.assertEqual(ReserveBook(store).execute("B7", "M9"), "unavailable")
        self.assertEqual(store.claims, {"B7": "M2"})


class MemoryTests(unittest.TestCase):
    def test_contract_and_instance_isolation(self) -> None:
        store = MemoryReservations()
        check_contract(store, store.claims.get)
        self.assertEqual(MemoryReservations().claims, {})


class SQLiteTests(unittest.TestCase):
    def setUp(self) -> None:
        self.connection = sqlite3.connect(":memory:", autocommit=False)
        self.addCleanup(self.connection.close)
        self.store = SQLiteReservations(self.connection)

    def read_owner(self, book: str) -> str | None:
        row = self.connection.execute(
            "SELECT member_id FROM reservations WHERE book_id = ?", (book,)
        ).fetchone()
        return str(row[0]) if row is not None else None

    def test_contract(self) -> None:
        check_contract(self.store, self.read_owner)

    def test_closed_connection_translates_failure(self) -> None:
        self.connection.close()
        with self.assertRaises(StorageUnavailable) as caught:
            self.store.claim("B7", "M2")
        self.assertIsInstance(caught.exception.__cause__, sqlite3.ProgrammingError)
        self.assertEqual(command("B7 M2", ReserveBook(self.store)), "storage error")

    def test_values_are_data_not_sql(self) -> None:
        book = "B7'); DROP TABLE reservations; --"
        self.assertTrue(self.store.claim(book, "M2"))
        self.assertEqual(self.read_owner(book), "M2")
        self.assertTrue(self.store.claim("B8", "M9"))

    def test_failed_statement_rolls_back_partial_work(self) -> None:
        self.assertTrue(self.store.claim("SAVED", "M1"))
        with self.connection:
            # FAIL leaves this statement's earlier work pending for rollback.
            self.connection.execute(
                "CREATE TRIGGER fail_after_insert AFTER INSERT ON reservations "
                "WHEN NEW.member_id = 'FAIL' "
                "BEGIN SELECT RAISE(FAIL, 'controlled write failure'); END"
            )
        with self.assertRaises(StorageUnavailable) as caught:
            self.store.claim("NEW", "FAIL")
        self.assertIsInstance(caught.exception.__cause__, sqlite3.IntegrityError)
        self.assertIsNone(self.read_owner("NEW"))
        self.assertEqual(self.read_owner("SAVED"), "M1")
        self.assertTrue(self.store.claim("RECOVERED", "M2"))


if __name__ == "__main__":
    unittest.main()
