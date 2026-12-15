"""Run one quote through a CLI and either of two catalog adapters."""

import argparse
from contextlib import closing
import sqlite3
import sys
from typing import Protocol


class UnknownProduct(Exception):
    pass


class InvalidQuantity(ValueError):
    pass


class Catalog(Protocol):
    def unit_price(self, sku: str) -> int:
        """Return cents, or raise UnknownProduct for an absent product."""
        raise NotImplementedError


class Quote:
    def __init__(self, catalog: Catalog) -> None:
        self.catalog = catalog

    def execute(self, sku: str, quantity: int) -> int:
        if quantity < 1:
            raise InvalidQuantity("quantity must be positive")
        return self.catalog.unit_price(sku) * quantity


class MemoryCatalog:
    def __init__(self, prices: dict[str, int]) -> None:
        self.prices = dict(prices)

    def unit_price(self, sku: str) -> int:
        try:
            return self.prices[sku]
        except KeyError as error:
            raise UnknownProduct(sku) from error


class SqliteCatalog:
    def __init__(self, connection: sqlite3.Connection) -> None:
        self.connection = connection

    def unit_price(self, sku: str) -> int:
        row = self.connection.execute(
            "SELECT cents FROM prices WHERE sku = ?", (sku,)
        ).fetchone()
        if row is None:
            raise UnknownProduct(sku)
        cents: object = row[0]
        if not isinstance(cents, int):
            raise ValueError("stored price must be integer cents")
        return cents


def run_cli(quote: Quote, sku: str, quantity_text: str) -> int:
    try:
        quantity = int(quantity_text)
    except ValueError:
        print("quantity must be an integer")
        return 2
    try:
        total = quote.execute(sku, quantity)
    except UnknownProduct:
        print(f"unknown product: {sku}")
        return 2
    except InvalidQuantity as error:
        print(error)
        return 2
    print(f"total_cents={total}")
    return 0


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("backend", choices=("memory", "sqlite"))
    parser.add_argument("sku")
    parser.add_argument("quantity")
    args = parser.parse_args(argv)
    if args.backend == "memory":
        return run_cli(Quote(MemoryCatalog({"BOOK": 400})), args.sku, args.quantity)
    # This database exists only for this process; no file is created.
    with closing(sqlite3.connect(":memory:")) as connection:
        connection.execute("CREATE TABLE prices (sku TEXT PRIMARY KEY, cents INTEGER)")
        connection.execute("INSERT INTO prices VALUES (?, ?)", ("BOOK", 400))
        connection.commit()
        return run_cli(Quote(SqliteCatalog(connection)), args.sku, args.quantity)


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
