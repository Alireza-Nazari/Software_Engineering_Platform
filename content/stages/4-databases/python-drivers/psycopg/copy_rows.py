"""Round-trip Python values through COPY using a session-local table."""

import os

import psycopg


def main() -> None:
    records: list[tuple[int, str, int | None]] = [
        (1, "roof\twest", 12),
        (2, "hall\nupper", None),
    ]
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        with conn.cursor() as cur:
            cur.execute(
                "CREATE TEMP TABLE copy_readings "
                "(id integer PRIMARY KEY, sensor text NOT NULL, value integer)"
            )
            with cur.copy("COPY copy_readings (id, sensor, value) FROM STDIN") as copy:
                for record in records:
                    copy.write_row(record)
            cur.execute("SELECT id, sensor, value FROM copy_readings ORDER BY id")
            assert cur.fetchall() == records
            with cur.copy(
                "COPY (SELECT id, sensor, value FROM copy_readings ORDER BY id) TO STDOUT"
            ) as copy_out:
                copy_out.set_types(["int4", "text", "int4"])
                exported = list(copy_out.rows())
            assert exported == records
            print(exported)
        print("before connection exit:", conn.info.transaction_status.name)
    print("round trip verified")


if __name__ == "__main__":
    main()
