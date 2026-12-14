"""Schedule overlapping SQLite writers without timing-dependent threads."""

import sqlite3
import sys

from retry_lab import connect, debit, initialize


def demonstrate(path: str) -> None:
    first = connect(path)
    second = connect(path)
    try:
        initialize(first)
        # Fail immediately on contention so the schedule needs no sleeps.
        second.execute("PRAGMA busy_timeout = 0")
        for key, amount, outcome in [("k1", 30, "COMMIT"), ("k2", 20, "ROLLBACK")]:
            first.execute("BEGIN IMMEDIATE")
            first.execute(
                "INSERT INTO receipts (account, request_key, amount) VALUES ('ana', ?, ?)",
                (key, amount),
            )
            first.execute("UPDATE accounts SET balance = balance - ? WHERE account = 'ana'", (amount,))
            first.execute(
                """UPDATE receipts SET balance_after = (SELECT balance FROM accounts WHERE account = 'ana')
                   WHERE account = 'ana' AND request_key = ?""",
                (key,),
            )
            # A still owns the write transaction when B attempts the same key.
            try:
                debit(second, "ana", key, amount)
            except sqlite3.OperationalError as error:
                if error.sqlite_errorcode != sqlite3.SQLITE_BUSY:
                    raise
                print(f"{key}: B blocked at BEGIN; no transaction: {not second.in_transaction}")
            else:
                raise AssertionError("B must not write while A owns the transaction")
            first.execute(outcome)  # Only the two constant transaction commands above.
            print(f"{key}: A {outcome}; B retry: {debit(second, 'ana', key, amount)}")
        print("current balance:", second.execute("SELECT balance FROM accounts").fetchone()[0])
        print("receipts:", second.execute("SELECT count(*) FROM receipts").fetchone()[0])
    finally:
        second.close()
        first.close()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("usage: python3 contention_lab.py NEW_DATABASE_PATH")
    demonstrate(sys.argv[1])
