"""Compare tuples, dictionaries, and a typed class on the same SQL result."""

import os
from dataclasses import dataclass

import psycopg
from psycopg.rows import class_row, dict_row


@dataclass(frozen=True)
class Reading:
    sensor: str
    value: int


def main() -> None:
    query = "SELECT %s::text AS sensor, %s::int AS value"
    params = ("roof", 12)
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        with conn.cursor() as cur:
            cur.execute(query, params)
            row = cur.fetchone()
            assert row is not None and cur.description is not None
            print(row)
            print("columns:", [(column.name, column.type_code) for column in cur.description])
            print("Python types:", [type(value).__name__ for value in row])
        with conn.cursor(row_factory=dict_row) as cur_dict:
            cur_dict.execute(query, params)
            record = cur_dict.fetchone()
            assert record is not None
            print(record["sensor"], record["value"])
        with conn.cursor(row_factory=class_row(Reading)) as cur_class:
            cur_class.execute(query, params)
            reading = cur_class.fetchone()
            assert reading == Reading("roof", 12)
            print(reading)


if __name__ == "__main__":
    main()
