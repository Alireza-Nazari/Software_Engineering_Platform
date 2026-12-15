import psycopg
import pytest

from inventory import add_product, find_by_color


def test_starts_empty(connection: psycopg.Connection) -> None:
    assert connection.execute("SELECT count(*) FROM products").fetchone() == (0,)


@pytest.mark.parametrize("color", ["red", "blue", "O'Reilly"])
def test_color_filter(connection: psycopg.Connection, color: str) -> None:
    assert connection.execute("SELECT count(*) FROM products").fetchone() == (0,)
    add_product(connection, "mug", {"color": color, "size": "small"})
    add_product(connection, "bowl", {"color": color, "size": "large"})
    add_product(connection, "cup", {"color": "green"})
    add_product(connection, "plate", {"size": "large"})
    assert find_by_color(connection, color) == ["bowl", "mug"]
    assert find_by_color(connection, "missing") == []


def test_duplicate_sku(connection: psycopg.Connection) -> None:
    add_product(connection, "mug", {"color": "red"})
    with pytest.raises(psycopg.errors.UniqueViolation):
        add_product(connection, "mug", {"color": "blue"})
