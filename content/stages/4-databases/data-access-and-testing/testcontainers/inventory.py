"""A data-access boundary that accepts its connection from the caller."""

import psycopg
from psycopg.types.json import Jsonb


def add_product(
    connection: psycopg.Connection, sku: str, attributes: dict[str, str]
) -> None:
    connection.execute(
        "INSERT INTO products (sku, attributes) VALUES (%s, %s)",
        (sku, Jsonb(attributes)),
    )


def find_by_color(connection: psycopg.Connection, color: str) -> list[str]:
    rows = connection.execute(
        "SELECT sku FROM products WHERE attributes @> %s ORDER BY sku",
        (Jsonb({"color": color}),),
    ).fetchall()
    return [row[0] for row in rows]
