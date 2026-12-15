"""Reproduce an aborted transaction, then restore the connection."""

import os

import psycopg


def main() -> None:
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        with conn.cursor() as cur:
            print("initial:", conn.info.transaction_status.name)
            try:
                cur.execute("SELECT 1 / 0")
            except psycopg.errors.DivisionByZero as error:
                print("first SQLSTATE:", error.sqlstate)
            print("after error:", conn.info.transaction_status.name)
            try:
                cur.execute("SELECT 42")
            except psycopg.errors.InFailedSqlTransaction as error:
                print("second SQLSTATE:", error.sqlstate)
            conn.rollback()
            print("after rollback:", conn.info.transaction_status.name)
            cur.execute("SELECT 42")
            assert cur.fetchone() == (42,)
            print("recovered:", conn.info.transaction_status.name)


if __name__ == "__main__":
    main()
