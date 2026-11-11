"""A local transaction model, not an HTTP server or payment integration."""

import sqlite3

Response = tuple[int, str]


def open_store(path: str = ":memory:") -> sqlite3.Connection:
    db = sqlite3.connect(path, autocommit=True)
    db.executescript("""
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY,
            account TEXT NOT NULL,
            quantity INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS results (
            account TEXT NOT NULL,
            operation TEXT NOT NULL,
            key TEXT NOT NULL,
            quantity INTEGER NOT NULL,
            status INTEGER NOT NULL,
            body TEXT NOT NULL,
            PRIMARY KEY (account, operation, key)
        );
    """)
    return db


def place_order(
    db: sqlite3.Connection,
    account: str,
    key: str,
    quantity: int,
    fail_before_commit: bool = False,
) -> Response:
    # The HTTP layer must authenticate and authorize the account first.
    if not key or len(key) > 128 or quantity <= 0:
        return 400, "invalid request"
    scope = (account, "POST /orders:v1", key)
    # Acquire SQLite's writer lock BEFORE looking for an existing result.
    db.execute("BEGIN IMMEDIATE")
    try:
        row = db.execute(
            "SELECT quantity, status, body FROM results "
            "WHERE account = ? AND operation = ? AND key = ?",
            scope,
        ).fetchone()
        if row is not None:
            if int(row[0]) != quantity:
                response: Response = (409, "key reused with different quantity")
            else:
                response = (int(row[1]), str(row[2]))
        else:
            cursor = db.execute(
                "INSERT INTO orders(account, quantity) VALUES (?, ?)",
                (account, quantity),
            )
            order_id = cursor.lastrowid
            assert order_id is not None
            response = (201, f'{{"order_id":{order_id}}}')
            if fail_before_commit:
                raise RuntimeError("simulated failure before commit")
            db.execute(
                "INSERT INTO results VALUES (?, ?, ?, ?, ?, ?)",
                (*scope, quantity, *response),
            )
        # SQL COMMIT is intentional: db.commit() is a no-op with autocommit=True.
        db.execute("COMMIT")
        return response
    except BaseException:
        if db.in_transaction:
            db.execute("ROLLBACK")
        raise


def main() -> None:
    db = open_store()
    print("first:", place_order(db, "alice", "purchase-7", 2))
    print("retry:", place_order(db, "alice", "purchase-7", 2))
    print("changed:", place_order(db, "alice", "purchase-7", 3))
    try:
        place_order(db, "alice", "purchase-8", 1, fail_before_commit=True)
    except RuntimeError:
        print("failure: rolled back")
    print("orders:", db.execute("SELECT COUNT(*) FROM orders").fetchone()[0])
    print("recovered:", place_order(db, "alice", "purchase-8", 1))
    print("orders:", db.execute("SELECT COUNT(*) FROM orders").fetchone()[0])
    db.close()


if __name__ == "__main__":
    main()
