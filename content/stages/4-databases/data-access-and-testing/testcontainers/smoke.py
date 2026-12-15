"""Run with Python 3.13 and a reachable Docker daemon."""

import psycopg
from testcontainers.community.postgres import PostgresContainer


def main() -> None:
    with PostgresContainer(
        "postgres:17.2-alpine",
        username="lesson",
        password="lesson",
        dbname="lesson",
        driver=None,
    ) as postgres:
        with psycopg.connect(postgres.get_connection_url()) as connection:
            row = connection.execute("SELECT 6 * 7").fetchone()
            assert row == (42,)
            print(row[0])


if __name__ == "__main__":
    main()
