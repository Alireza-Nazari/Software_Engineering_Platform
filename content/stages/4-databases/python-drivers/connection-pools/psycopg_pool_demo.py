"""Run against a disposable PostgreSQL database using DATABASE_URL."""

import os

from psycopg_pool import ConnectionPool, PoolTimeout


def main() -> None:
    with ConnectionPool(
        conninfo=os.environ["DATABASE_URL"],
        min_size=1,
        max_size=1,
        timeout=1.0,
        max_waiting=8,
        open=False,
        kwargs={"connect_timeout": 3},
    ) as pool:
        pool.wait(timeout=5.0)
        with pool.connection() as conn:
            first_pid = conn.info.backend_pid
            conn.execute("CREATE TEMP TABLE pool_notes (note text)")
            conn.execute("INSERT INTO pool_notes VALUES (%s)", ("saved",))

        try:
            with pool.connection() as conn:
                conn.execute("INSERT INTO pool_notes VALUES (%s)", ("discarded",))
                raise ValueError("cancel this unit of work")
        except ValueError:
            print("failed unit rolled back")

        with pool.connection() as conn:
            print("same session:", conn.info.backend_pid == first_pid)
            rows = conn.execute("SELECT note FROM pool_notes ORDER BY note").fetchall()
            assert rows == [("saved",)]
            print("notes:", rows)
            conn.execute("DROP TABLE pool_notes")
            try:
                with pool.connection(timeout=0.05):
                    raise AssertionError("the only connection is already borrowed")
            except PoolTimeout:
                print("second checkout timed out")

        with pool.connection() as conn:
            result = conn.execute("SELECT 1").fetchone()
            assert result == (1,)
            print("usable afterward:", result)


if __name__ == "__main__":
    main()
