from dataclasses import dataclass
import sqlite3
from typing import Protocol

@dataclass(frozen=True)
class Invoice:
    invoice_id: int
    prices: tuple[int, int]

class InvoiceNotFound(Exception):
    pass

MAX_INVOICE_ID = 2**63 - 1

class InvoiceReader(Protocol):
    def get(self, invoice_id: int) -> Invoice:
        """For a valid ID, return complete values or raise InvoiceNotFound."""
        raise NotImplementedError

class MemoryInvoices:
    def __init__(self, rows: dict[int, tuple[int, int]]) -> None:
        self.rows = dict(rows)

    def get(self, invoice_id: int) -> Invoice:
        try:
            prices = self.rows[invoice_id]
        except KeyError as error:
            raise InvoiceNotFound(invoice_id) from error
        return Invoice(invoice_id, prices)

class SqliteInvoices:
    def __init__(self, connection: sqlite3.Connection) -> None:
        self.connection = connection

    def get(self, invoice_id: int) -> Invoice:
        cursor = self.connection.execute(
            "SELECT first_cents, second_cents FROM invoices WHERE id = ?",
            (invoice_id,),
        )
        try:
            row = cursor.fetchone()
        finally:
            cursor.close()
        if row is None:
            raise InvoiceNotFound(invoice_id)
        first, second = row
        if type(first) is not int or type(second) is not int:
            raise ValueError("stored prices must be integer cents")
        return Invoice(invoice_id, (first, second))

def invoice_total(reader: InvoiceReader, invoice_id: int) -> int:
    invoice = reader.get(invoice_id)
    if any(price < 0 for price in invoice.prices):
        raise ValueError("negative line price")
    return sum(invoice.prices)

def http_invoice(reader: InvoiceReader, text: str) -> tuple[int, str]:
    try:
        invoice_id = int(text)
        if not 1 <= invoice_id <= MAX_INVOICE_ID:
            raise ValueError("invoice id outside supported range")
    except ValueError:
        return 400, "invalid invoice id"
    try:
        amount = invoice_total(reader, invoice_id)
    except InvoiceNotFound:
        return 404, "invoice not found"
    return 200, str(amount)

def check_reader(reader: InvoiceReader) -> None:
    assert reader.get(7) == Invoice(7, (1200, 3000))
    assert invoice_total(reader, 7) == 4200
    assert invoice_total(reader, 7) == 4200  # Repeated reads must not exhaust data.
    assert reader.get(10) == Invoice(10, (0, 0))
    assert http_invoice(reader, "10") == (200, "0")
    try:
        reader.get(8)
    except InvoiceNotFound as error:
        assert error.args == (8,)
    else:
        raise AssertionError("missing invoice accepted")
    try:
        http_invoice(reader, "9")
    except ValueError as error:
        assert str(error) == "negative line price"
    else:
        raise AssertionError("stored corruption hidden")
    assert http_invoice(reader, "7") == (200, "4200")
    assert http_invoice(reader, "8") == (404, "invoice not found")
    assert http_invoice(reader, "bad") == (400, "invalid invoice id")
    for text in ("0", "-1", str(MAX_INVOICE_ID + 1)):
        assert http_invoice(reader, text) == (400, "invalid invoice id")

def main() -> None:
    memory = MemoryInvoices({7: (1200, 3000), 9: (-1, 3000), 10: (0, 0)})
    check_reader(memory)
    print("memory contract: passed")
    connection = sqlite3.connect(":memory:")
    try:
        connection.execute(
            "CREATE TABLE invoices (id INTEGER PRIMARY KEY, "
            "first_cents INTEGER NOT NULL, second_cents INTEGER NOT NULL)"
        ).close()
        connection.execute("INSERT INTO invoices VALUES (7, 1200, 3000)").close()
        connection.execute("INSERT INTO invoices VALUES (9, -1, 3000)").close()
        connection.execute("INSERT INTO invoices VALUES (10, 0, 0)").close()
        reader = SqliteInvoices(connection)
        check_reader(reader)
        saved = reader.get(7)
        print("sqlite contract: passed")
        connection.execute("UPDATE invoices SET first_cents = 12.5 WHERE id = 7").close()
        try:
            reader.get(7)
        except ValueError as error:
            assert str(error) == "stored prices must be integer cents"
            print("fractional cents: rejected")
        else:
            raise AssertionError("fractional cents silently converted")
    finally:
        connection.close()
    print("after close:", sum(saved.prices))
    try:
        reader.get(7)
    except sqlite3.ProgrammingError:
        print("closed storage: error preserved")
    else:
        raise AssertionError("closed storage failure hidden")
    print("web:", http_invoice(memory, "7"))
    print("report:", invoice_total(memory, 7))

if __name__ == "__main__":
    main()
