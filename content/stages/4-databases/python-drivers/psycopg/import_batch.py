"""Atomically record a batch and its readings; temporary tables only."""

import os
from collections.abc import Iterable
from dataclasses import dataclass
from typing import Any

import psycopg
from psycopg.rows import class_row


@dataclass(frozen=True)
class Summary:
    batch_id: int
    reading_count: int


def import_batch(
    conn: psycopg.Connection[tuple[Any, ...]],
    batch_id: int,
    rows: Iterable[tuple[str, int]],
) -> Summary:
    # This function requires an idle autocommit connection and owns one transaction.
    if (
        not conn.autocommit
        or conn.info.transaction_status != psycopg.pq.TransactionStatus.IDLE
    ):
        raise ValueError("import_batch requires an idle autocommit connection")
    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute("INSERT INTO batches (id) VALUES (%s)", (batch_id,))
            with cur.copy("COPY readings (batch_id, sensor, value) FROM STDIN") as copy:
                for sensor, value in rows:
                    copy.write_row((batch_id, sensor, value))
        with conn.cursor(row_factory=class_row(Summary)) as result:
            result.execute(
                "SELECT %s::int AS batch_id, count(*) AS reading_count "
                "FROM readings WHERE batch_id = %s",
                (batch_id, batch_id),
            )
            summary = result.fetchone()
            assert summary is not None
    return summary


def main() -> None:
    with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True) as conn:
        with conn.cursor() as cur:
            cur.execute("CREATE TEMP TABLE batches (id integer PRIMARY KEY)")
            cur.execute(
                "CREATE TEMP TABLE readings ("
                "batch_id integer REFERENCES batches(id), "
                "sensor text NOT NULL, value integer NOT NULL CHECK (value >= 0), "
                "PRIMARY KEY (batch_id, sensor))"
            )
        print(import_batch(conn, 1, [("roof", 12), ("hall", 9)]))
        try:
            import_batch(conn, 2, [("roof", 14), ("hall", -1)])
        except psycopg.errors.CheckViolation:
            print("invalid batch rolled back")
        with conn.cursor() as cur:
            cur.execute("SELECT count(*) FROM batches WHERE id = 2")
            assert cur.fetchone() == (0,)
            cur.execute("SELECT count(*) FROM readings WHERE batch_id = 2")
            assert cur.fetchone() == (0,)
        print(import_batch(conn, 2, [("roof", 14), ("hall", 10)]))
        print("final state:", conn.info.transaction_status.name)


if __name__ == "__main__":
    main()
