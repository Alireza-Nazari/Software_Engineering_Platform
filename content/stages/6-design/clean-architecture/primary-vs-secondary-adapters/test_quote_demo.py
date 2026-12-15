"""Run with python3 -B test_quote_demo.py; uses only the standard library."""

from contextlib import closing, redirect_stdout
from io import StringIO
import sqlite3

from quote_demo import Catalog, MemoryCatalog, Quote, SqliteCatalog, UnknownProduct, main, run_cli


def check_catalog(catalog: Catalog) -> None:
    for sku, cents in (("BOOK", 400), ("PEN", 90), ("GIFT", 0)):
        assert catalog.unit_price(sku) == cents
        assert Quote(catalog).execute(sku, 3) == cents * 3
    for sku in ("MISSING", "BOOK' OR 1=1 --"):
        try:
            catalog.unit_price(sku)
        except UnknownProduct as error:
            assert error.args == (sku,)
        else:
            raise AssertionError("absent SKU must raise UnknownProduct")


def check_catalogs() -> None:
    prices = {"BOOK": 400, "PEN": 90, "GIFT": 0}
    check_catalog(MemoryCatalog(prices))
    with closing(sqlite3.connect(":memory:")) as connection:
        connection.execute("CREATE TABLE prices (sku TEXT PRIMARY KEY, cents INTEGER)")
        connection.executemany("INSERT INTO prices VALUES (?, ?)", prices.items())
        connection.commit()
        check_catalog(SqliteCatalog(connection))


def check_validation_order() -> None:
    class UnexpectedLookup:
        def unit_price(self, sku: str) -> int:
            raise AssertionError("invalid input reached the catalog")

    quote = Quote(UnexpectedLookup())
    for text, expected in (
        ("two", "quantity must be an integer\n"),
        ("0", "quantity must be positive\n"),
        ("-1", "quantity must be positive\n"),
    ):
        output = StringIO()
        with redirect_stdout(output):
            status = run_cli(quote, "BOOK", text)
        assert status == 2
        assert output.getvalue() == expected


def check_malformed_storage() -> None:
    with closing(sqlite3.connect(":memory:")) as connection:
        connection.execute("CREATE TABLE prices (sku TEXT PRIMARY KEY, cents INTEGER)")
        for value in (400.75, "invalid", None):
            connection.execute("DELETE FROM prices")
            connection.execute("INSERT INTO prices VALUES (?, ?)", ("BOOK", value))
            try:
                SqliteCatalog(connection).unit_price("BOOK")
            except ValueError as error:
                assert str(error) == "stored price must be integer cents"
            else:
                raise AssertionError("malformed price was accepted or truncated")
    # A closed real connection fails; it must not become an unknown or free product.
    output = StringIO()
    try:
        with redirect_stdout(output):
            run_cli(Quote(SqliteCatalog(connection)), "BOOK", "2")
    except sqlite3.ProgrammingError:
        pass
    else:
        raise AssertionError("closed connection became a successful lookup")
    assert output.getvalue() == ""


def check_unexpected_errors() -> None:
    for error in (ValueError("malformed stored price"), sqlite3.OperationalError("unavailable")):
        class FailingCatalog:
            def unit_price(self, sku: str) -> int:
                raise error

        output = StringIO()
        try:
            with redirect_stdout(output):
                run_cli(Quote(FailingCatalog()), "BOOK", "2")
        except type(error) as caught:
            assert caught is error
        else:
            raise AssertionError("unexpected catalog error was swallowed")
        assert output.getvalue() == ""


def check_cli() -> None:
    for backend in ("memory", "sqlite"):
        for sku, quantity, expected_status, expected_output in (
            ("BOOK", "2", 0, "total_cents=800\n"),
            ("MISSING", "2", 2, "unknown product: MISSING\n"),
            ("BOOK", "0", 2, "quantity must be positive\n"),
            ("BOOK", "two", 2, "quantity must be an integer\n"),
        ):
            output = StringIO()
            with redirect_stdout(output):
                status = main([backend, sku, quantity])
            assert status == expected_status
            assert output.getvalue() == expected_output


if __name__ == "__main__":
    check_catalogs()
    print("catalog contracts: passed (memory, sqlite)")
    check_validation_order()
    check_malformed_storage()
    check_unexpected_errors()
    check_cli()
    print("failure boundaries: passed")
