"""Run with DATABASE_URL pointing to a PostgreSQL practice database."""

import os

import psycopg


def main() -> None:
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT %s::text AS label, %s::int AS reading", ("O'Brien", 12))
            row = cur.fetchone()
            assert row == ("O'Brien", 12)
            print(row)
            print(cur.fetchone())
        print("cursor closed:", cur.closed)
    print("connection closed:", conn.closed)


if __name__ == "__main__":
    main()
