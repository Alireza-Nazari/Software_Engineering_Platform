"""A database-only debit with durable retry receipts; Python 3.13, SQLite 3.35+."""

import sqlite3
import sys


def connect(path: str) -> sqlite3.Connection:
    db = sqlite3.connect(path, autocommit=True, timeout=1.0)
    db.execute("PRAGMA foreign_keys = ON")
    return db


def initialize(db: sqlite3.Connection) -> None:
    db.executescript("""
        CREATE TABLE accounts (
            account TEXT PRIMARY KEY NOT NULL,
            balance INTEGER NOT NULL CHECK (balance >= 0)
        );
        CREATE TABLE receipts (
            account TEXT NOT NULL REFERENCES accounts(account),
            request_key TEXT NOT NULL,
            amount INTEGER NOT NULL CHECK (amount > 0),
            balance_after INTEGER,
            PRIMARY KEY (account, request_key)
        );
        INSERT INTO accounts VALUES ('ana', 100);
    """)


def debit(
    db: sqlite3.Connection,
    account: str,
    key: str,
    amount: int,
    *,
    fail_before_commit: bool = False,
) -> int:
    if not key or type(amount) is not int or not 0 < amount <= 2**63 - 1:
        raise ValueError("key and positive 64-bit integer amount required")
    db.execute("BEGIN IMMEDIATE")
    try:
        claimed = db.execute(
            """INSERT INTO receipts (account, request_key, amount)
               VALUES (?, ?, ?)
               ON CONFLICT (account, request_key) DO NOTHING
               RETURNING request_key""",
            (account, key, amount),
        ).fetchall()
        if not claimed:
            saved = db.execute(
                """SELECT amount, balance_after FROM receipts
                   WHERE account = ? AND request_key = ?""",
                (account, key),
            ).fetchone()
            if saved is None or saved[1] is None:
                raise RuntimeError("incomplete receipt")
            if saved[0] != amount:
                raise ValueError("key reused with different amount")
            result = int(saved[1])
        else:
            changed = db.execute(
                """UPDATE accounts SET balance = balance - ?
                   WHERE account = ? AND balance >= ? RETURNING balance""",
                (amount, account, amount),
            ).fetchall()
            if not changed:
                raise ValueError("insufficient balance")
            result = int(changed[0][0])
            if fail_before_commit:
                # Fail in the dangerous gap: debit applied, receipt unfinished.
                raise RuntimeError("simulated failure before commit")
            db.execute(
                """UPDATE receipts SET balance_after = ?
                   WHERE account = ? AND request_key = ?""",
                (result, account, key),
            )
        db.execute("COMMIT")
        return result
    except BaseException:
        if db.in_transaction:
            db.execute("ROLLBACK")
        raise


def demonstrate(db: sqlite3.Connection) -> None:
    print("retry k1:", debit(db, "ana", "k1", 30))
    try:
        debit(db, "ana", "k1", 40)
    except ValueError as error:
        print("mismatch:", error)
    try:
        debit(db, "ana", "k2", 20, fail_before_commit=True)
    except RuntimeError as error:
        print("rollback:", error)
    print("after rollback:", db.execute("SELECT balance FROM accounts").fetchone()[0])
    print("new k2:", debit(db, "ana", "k2", 20))
    print("old k1:", debit(db, "ana", "k1", 30))
    print("current balance:", db.execute("SELECT balance FROM accounts").fetchone()[0])
    print("receipts:", db.execute("SELECT count(*) FROM receipts").fetchone()[0])


def main(path: str, phase: str) -> None:
    db = connect(path)
    try:
        if phase == "first":
            initialize(db)
            debit(db, "ana", "k1", 30)  # Deliberately discard the committed response.
            print("k1 committed; response discarded")
        elif phase == "retry":
            demonstrate(db)
        else:
            raise ValueError("phase must be first or retry")
    finally:
        db.close()


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("usage: python3 retry_lab.py DATABASE_PATH first|retry")
    main(sys.argv[1], sys.argv[2])
