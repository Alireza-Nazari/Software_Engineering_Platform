"""Testing each ring: Python 3.13, standard library only, no server or files.

Run: python3 -B ring_lab.py
Focused run: python3 -B -m unittest ring_lab.ApplicationTests
The sections would be separate modules in an application.
"""

from collections.abc import Callable
from contextlib import closing
import io
import sqlite3
import unittest
from typing import Protocol
from unittest.mock import create_autospec


# Domain: trusted integer inputs; available stock is nonnegative.
def remaining(available: int, quantity: int) -> int:
    if quantity <= 0:
        raise ValueError("quantity must be positive")
    if quantity > available:
        raise ValueError("insufficient stock")
    return available - quantity


# Application-owned port. Amounts are integers from 0 through 2**63 - 1.
# save replaces or creates a value for one key; callers supply valid amounts.
class Stock(Protocol):
    def load(self, sku: str) -> int:
        raise NotImplementedError

    def save(self, sku: str, amount: int) -> None:
        raise NotImplementedError


def reserve(stock: Stock, sku: str, quantity: int) -> int:
    amount = remaining(stock.load(sku), quantity)
    stock.save(sku, amount)
    return amount


class MemoryStock:
    def __init__(self) -> None:
        self.rows: dict[str, int] = {}

    def load(self, sku: str) -> int:
        return self.rows[sku]

    def save(self, sku: str, amount: int) -> None:
        self.rows[sku] = amount


class SQLiteStock:
    def __init__(self, connection: sqlite3.Connection) -> None:
        self.connection = connection

    def load(self, sku: str) -> int:
        row = self.connection.execute(
            "SELECT amount FROM stock WHERE sku = ?", (sku,)
        ).fetchone()
        if row is None:
            raise KeyError(sku)
        return int(row[0])

    def save(self, sku: str, amount: int) -> None:
        self.connection.execute(
            "INSERT INTO stock (sku, amount) VALUES (?, ?) "
            "ON CONFLICT(sku) DO UPDATE SET amount = excluded.amount",
            (sku, amount),
        )


def open_database() -> sqlite3.Connection:
    connection = sqlite3.connect(":memory:", autocommit=True)
    try:
        connection.execute(
            "CREATE TABLE stock (sku TEXT PRIMARY KEY, "
            "amount INTEGER NOT NULL CHECK(amount >= 0))"
        )
    except Exception:
        connection.close()
        raise
    return connection


UseCase = Callable[[str, int], int]
Response = tuple[int, dict[str, object]]


# Primary adapter: a decoded request, not an actual HTTP server.
def handle(payload: dict[str, object], use_case: UseCase) -> Response:
    sku = payload.get("sku")
    quantity = payload.get("quantity")
    if not isinstance(sku, str) or not sku or type(quantity) is not int:
        return 400, {"error": "invalid request"}
    try:
        amount = use_case(sku, quantity)
    except KeyError:
        return 404, {"error": "unknown sku"}
    except ValueError as error:
        return 409, {"error": str(error)}
    return 200, {"remaining": amount}


# Composition root: this is the only function that selects the real adapter.
def compose(connection: sqlite3.Connection) -> Callable[[dict[str, object]], Response]:
    stock = SQLiteStock(connection)

    def use_case(sku: str, quantity: int) -> int:
        return reserve(stock, sku, quantity)

    def endpoint(payload: dict[str, object]) -> Response:
        return handle(payload, use_case)

    return endpoint


def stock_contract(stock: Stock) -> None:
    """Requires a fresh store; checks behavior, not SQL or internal call order."""
    case = unittest.TestCase()
    with case.assertRaises(KeyError):
        stock.load("missing")
    stock.save("pen", 5)
    stock.save("book", 9)
    case.assertEqual(stock.load("pen"), 5)
    stock.save("pen", 3)
    case.assertEqual(stock.load("pen"), 3)
    case.assertEqual(stock.load("book"), 9)
    stock.save("pen", 0)
    case.assertEqual(stock.load("pen"), 0)
    unusual = "reader's pen; --"
    stock.save(unusual, 2)
    case.assertEqual(stock.load(unusual), 2)
    case.assertEqual(stock.load("book"), 9)
    stock.save("bulk", 2**63 - 1)
    case.assertEqual(stock.load("bulk"), 2**63 - 1)


class DomainTests(unittest.TestCase):
    def test_partial(self) -> None:
        self.assertEqual(remaining(5, 2), 3)

    def test_exact(self) -> None:
        self.assertEqual(remaining(5, 5), 0)

    def test_invalid_requests(self) -> None:
        for quantity in (0, -1, 6):
            with self.subTest(quantity=quantity), self.assertRaises(ValueError):
                remaining(5, quantity)


class ApplicationTests(unittest.TestCase):
    def setUp(self) -> None:
        self.stock = MemoryStock()
        self.stock.save("pen", 5)

    def test_success_is_saved(self) -> None:
        self.assertEqual(reserve(self.stock, "pen", 2), 3)
        self.assertEqual(self.stock.load("pen"), 3)

    def test_rejection_does_not_save(self) -> None:
        for quantity in (0, -1, 6):
            with self.subTest(quantity=quantity):
                stock = create_autospec(Stock, instance=True, spec_set=True)
                stock.load.return_value = 5
                with self.assertRaises(ValueError):
                    reserve(stock, "pen", quantity)
                stock.save.assert_not_called()

    def test_unknown_does_not_save(self) -> None:
        stock = create_autospec(Stock, instance=True, spec_set=True)
        stock.load.side_effect = KeyError("missing")
        with self.assertRaises(KeyError):
            reserve(stock, "missing", 1)
        stock.save.assert_not_called()

    def test_write_failure_is_not_success(self) -> None:
        stock = create_autospec(Stock, instance=True, spec_set=True)
        stock.load.return_value = 5
        stock.save.side_effect = OSError("storage unavailable")
        with self.assertRaises(OSError):
            reserve(stock, "pen", 2)


def use_case_signature(sku: str, quantity: int) -> int:
    raise NotImplementedError("Only the call signature is used by autospec")


class InterfaceTests(unittest.TestCase):
    def test_translation(self) -> None:
        use_case = create_autospec(use_case_signature, spec_set=True)
        use_case.return_value = 3
        self.assertEqual(handle({"sku": "pen", "quantity": 2}, use_case),
                         (200, {"remaining": 3}))
        use_case.assert_called_once_with("pen", 2)

    def test_malformed_input_stops_here(self) -> None:
        invalid_quantities: list[object] = ["2", True, None, 2.0, []]
        for quantity in invalid_quantities:
            with self.subTest(quantity=quantity):
                use_case = create_autospec(use_case_signature, spec_set=True)
                self.assertEqual(handle({"sku": "pen", "quantity": quantity}, use_case),
                                 (400, {"error": "invalid request"}))
                use_case.assert_not_called()

    def test_invalid_sku_stops_here(self) -> None:
        for sku in ("", None, 42):
            with self.subTest(sku=sku):
                use_case = create_autospec(use_case_signature, spec_set=True)
                self.assertEqual(handle({"sku": sku, "quantity": 2}, use_case),
                                 (400, {"error": "invalid request"}))
                use_case.assert_not_called()

    def test_missing_fields_stop_here(self) -> None:
        incomplete_payloads: list[dict[str, object]] = [{}, {"sku": "pen"}, {"quantity": 2}]
        for payload in incomplete_payloads:
            with self.subTest(payload=payload):
                use_case = create_autospec(use_case_signature, spec_set=True)
                self.assertEqual(handle(payload, use_case),
                                 (400, {"error": "invalid request"}))
                use_case.assert_not_called()

    def test_business_rejection(self) -> None:
        use_case = create_autospec(use_case_signature, spec_set=True)
        use_case.side_effect = ValueError("insufficient stock")
        self.assertEqual(handle({"sku": "pen", "quantity": 6}, use_case),
                         (409, {"error": "insufficient stock"}))

    def test_unknown_sku(self) -> None:
        use_case = create_autospec(use_case_signature, spec_set=True)
        use_case.side_effect = KeyError("missing")
        self.assertEqual(handle({"sku": "missing", "quantity": 1}, use_case),
                         (404, {"error": "unknown sku"}))

    def test_storage_failure_is_not_a_response(self) -> None:
        use_case = create_autospec(use_case_signature, spec_set=True)
        use_case.side_effect = OSError("storage unavailable")
        with self.assertRaises(OSError):
            handle({"sku": "pen", "quantity": 2}, use_case)


class ContractTests(unittest.TestCase):
    def test_memory(self) -> None:
        stock_contract(MemoryStock())

    def test_sqlite(self) -> None:
        with closing(open_database()) as connection:
            stock_contract(SQLiteStock(connection))


class WiringTests(unittest.TestCase):
    def test_request_reaches_database(self) -> None:
        with closing(open_database()) as connection:
            connection.execute("INSERT INTO stock VALUES (?, ?)", ("pen", 5))
            endpoint = compose(connection)
            self.assertEqual(endpoint({"sku": "pen", "quantity": 2}),
                             (200, {"remaining": 3}))
            row = connection.execute("SELECT amount FROM stock WHERE sku = ?",
                                     ("pen",)).fetchone()
            self.assertEqual(row, (3,))


class BrokenSQLiteStock(SQLiteStock):
    def save(self, sku: str, amount: int) -> None:
        # BUG: ignoring conflicts makes later saves silently keep the old amount.
        self.connection.execute("INSERT OR IGNORE INTO stock VALUES (?, ?)",
                                (sku, amount))


def debug_contract() -> None:
    stock_contract(MemoryStock())
    print("memory contract: PASS")
    with closing(open_database()) as connection:
        try:
            stock_contract(BrokenSQLiteStock(connection))
        except AssertionError:
            print("broken SQLite contract: FAIL (replacement was ignored)")
        else:
            raise AssertionError("the contract did not detect the bug")
    with closing(open_database()) as connection:
        stock_contract(SQLiteStock(connection))
        print("fixed SQLite contract: PASS")


def main() -> None:
    output = io.StringIO()
    groups = (DomainTests, ApplicationTests, InterfaceTests, ContractTests, WiringTests)
    for group in groups:
        suite = unittest.defaultTestLoader.loadTestsFromTestCase(group)
        result = unittest.TextTestRunner(stream=output).run(suite)
        if not result.wasSuccessful():
            raise SystemExit(output.getvalue())
        print(f"{group.__name__}: {result.testsRun} passed")
    debug_contract()


if __name__ == "__main__":
    main()
