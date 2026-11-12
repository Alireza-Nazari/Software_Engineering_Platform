"""Run with Python 3.13+: a local outbox, relay retry, and transactional inbox.

The broker is an in-memory stand-in. Temporary SQLite files live beside this
script and are removed at exit. No network or third-party packages are needed.
"""

import sqlite3
from pathlib import Path
from tempfile import TemporaryDirectory


def open_database(path: Path) -> sqlite3.Connection:
    return sqlite3.connect(path, autocommit=False)


def create_schema(source: sqlite3.Connection, consumer: sqlite3.Connection) -> None:
    with source:
        source.execute("CREATE TABLE orders (id INTEGER PRIMARY KEY)")
        source.execute("""CREATE TABLE outbox (
            event_id TEXT PRIMARY KEY, order_id INTEGER NOT NULL,
            published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0, 1))
        )""")
    with consumer:
        consumer.execute("CREATE TABLE processed (event_id TEXT PRIMARY KEY)")
        consumer.execute("""CREATE TABLE receipts (
            id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL
        )""")


def place_order(source: sqlite3.Connection, order_id: int, event_id: str) -> None:
    with source:
        source.execute("INSERT INTO orders VALUES (?)", (order_id,))
        source.execute(
            "INSERT INTO outbox (event_id, order_id) VALUES (?, ?)",
            (event_id, order_id),
        )


def relay_once(
    source: sqlite3.Connection,
    broker: list[tuple[str, int]],
    *,
    stop_after_accept: bool = False,
) -> None:
    # Single relay only. Production workers need a coordinated claim protocol.
    with source:
        rows = source.execute(
            "SELECT event_id, order_id FROM outbox WHERE published = 0 "
            "ORDER BY event_id LIMIT 10"
        ).fetchall()
    for event_id, order_id in rows:
        broker.append((event_id, order_id))  # Simulated confirmed acceptance.
        if stop_after_accept:
            raise RuntimeError("relay stopped after broker acceptance")
        with source:
            source.execute(
                "UPDATE outbox SET published = 1 WHERE event_id = ?", (event_id,)
            )


def consume(consumer: sqlite3.Connection, event_id: str, order_id: int) -> bool:
    with consumer:
        inserted = consumer.execute(
            "INSERT INTO processed VALUES (?) ON CONFLICT(event_id) DO NOTHING",
            (event_id,),
        ).rowcount
        if inserted == 0:
            return False
        # The receipt and its deduplication marker commit or roll back together.
        consumer.execute("INSERT INTO receipts (order_id) VALUES (?)", (order_id,))
    return True


def main() -> None:
    with TemporaryDirectory(prefix="outbox-lab-", dir=Path(__file__).resolve().parent) as folder:
        source_path = Path(folder) / "orders.sqlite3"
        consumer_path = Path(folder) / "consumer.sqlite3"
        source = open_database(source_path)
        consumer = open_database(consumer_path)
        try:
            create_schema(source, consumer)
            place_order(source, 42, "evt-42")

            try:
                place_order(source, 43, "evt-42")  # Duplicate ID forces rollback.
            except sqlite3.IntegrityError:
                print("rejected event: order 43 rolled back")
            assert source.execute("SELECT id FROM orders ORDER BY id").fetchall() == [(42,)]

            source.close()
            source = open_database(source_path)
            with source:
                print("reopened orders:", source.execute("SELECT id FROM orders").fetchall())
                print("pending:", source.execute(
                    "SELECT event_id FROM outbox WHERE published = 0"
                ).fetchall())

            broker: list[tuple[str, int]] = []
            try:
                relay_once(source, broker, stop_after_accept=True)
            except RuntimeError as error:
                print(error)
            source.close()
            source = open_database(source_path)
            relay_once(source, broker)
            print("broker IDs:", [event_id for event_id, _ in broker])

            results: list[bool] = []
            for event_id, order_id in broker:
                results.append(consume(consumer, event_id, order_id))
                consumer.close()
                consumer = open_database(consumer_path)
            print("consumer applied:", results)
            receipts = consumer.execute("SELECT order_id FROM receipts").fetchall()
            pending = source.execute("SELECT count(*) FROM outbox WHERE published = 0").fetchone()
            print("receipts:", receipts)
            print("pending count:", pending[0])
            assert broker == [("evt-42", 42), ("evt-42", 42)]
            assert results == [True, False]
            assert receipts == [(42,)]
            assert pending == (0,)
        finally:
            source.close()
            consumer.close()


if __name__ == "__main__":
    main()
