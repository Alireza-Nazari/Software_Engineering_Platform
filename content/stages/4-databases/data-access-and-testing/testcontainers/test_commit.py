from pathlib import Path

import psycopg
from testcontainers.community.postgres import PostgresContainer

from inventory import add_product, find_by_color


def test_committed_product_is_visible() -> None:
    # This test commits, so it owns a separate database lifetime.
    with PostgresContainer(
        "postgres:17.2-alpine",
        username="lesson",
        password="lesson",
        dbname="lesson",
        driver=None,
    ) as postgres:
        url = postgres.get_connection_url()
        schema = Path(__file__).with_name("schema.sql").read_text(encoding="utf-8")
        with psycopg.connect(url) as writer:
            writer.execute(schema)
            add_product(writer, "mug", {"color": "red"})
        with psycopg.connect(url) as reader:
            assert find_by_color(reader, "red") == ["mug"]
