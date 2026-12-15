"""Contrast safe composition with four rejected queries on temporary data."""

import os

import psycopg
from psycopg import sql


def main() -> None:
    label = "O'Brien"
    # Each deliberate SQL error ends its own transaction in this demonstration.
    with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True) as conn:
        with conn.cursor() as cur:
            cur.execute('CREATE TEMP TABLE "sensor readings" (sensor text, value integer)')
            cur.execute(
                'INSERT INTO "sensor readings" VALUES (%s, %s)', (label, 12)
            )
            table = "sensor readings"
            if table not in {"sensor readings"}:
                raise ValueError("table not allowed")
            query = sql.SQL("SELECT value FROM {} WHERE sensor = %s").format(
                sql.Identifier(table)
            )
            print(query.as_string(conn))
            cur.execute(query, (label,))
            print("bound result:", cur.fetchone())
            failures: list[tuple[str, str, tuple[object, ...]]] = [
                ("pasted text", f"SELECT '{label}'::text", ()),
                ("integer placeholder", "SELECT %d::int", (12,)),
                ("quoted placeholder", "SELECT '%s'::text", (label,)),
                ("table placeholder", "SELECT value FROM %s", (table,)),
            ]
            for name, bad_query, parameters in failures:
                try:
                    cur.execute(bad_query, parameters)
                except psycopg.Error as error:
                    print(name + ":", type(error).__name__)
                else:
                    raise AssertionError("the invalid query unexpectedly succeeded")


if __name__ == "__main__":
    main()
