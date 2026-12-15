from collections.abc import Iterator
from pathlib import Path

import psycopg
import pytest
from testcontainers.community.postgres import PostgresContainer


@pytest.fixture(scope="session")
def database_url() -> Iterator[str]:
    with PostgresContainer(
        "postgres:17.2-alpine",
        username="lesson",
        password="lesson",
        dbname="lesson",
        driver=None,
    ) as postgres:
        url = postgres.get_connection_url()
        schema = Path(__file__).with_name("schema.sql").read_text(encoding="utf-8")
        with psycopg.connect(url) as setup:
            setup.execute(schema)
        yield url


@pytest.fixture
def connection(database_url: str) -> Iterator[psycopg.Connection]:
    conn = psycopg.connect(database_url)
    try:
        yield conn
    finally:
        try:
            conn.rollback()
        finally:
            conn.close()
