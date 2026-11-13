"""Database-only reset lab; password verifier strings are test fixtures."""

import hashlib
import secrets
import sqlite3
from collections.abc import Callable


def digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def make_database() -> sqlite3.Connection:
    db = sqlite3.connect(":memory:", autocommit=True)
    db.execute("PRAGMA foreign_keys = ON")
    db.executescript("""
        CREATE TABLE accounts (
            id INTEGER PRIMARY KEY,
            password_hash TEXT NOT NULL
        );
        CREATE TABLE resets (
            digest TEXT PRIMARY KEY,
            account_id INTEGER NOT NULL REFERENCES accounts(id),
            expires_at INTEGER NOT NULL
        );
        CREATE INDEX resets_account ON resets(account_id);
        CREATE TABLE sessions (
            id INTEGER PRIMARY KEY,
            account_id INTEGER NOT NULL REFERENCES accounts(id)
        );
        INSERT INTO accounts VALUES (7, 'verifier-before');
        INSERT INTO sessions VALUES (1, 7);
    """)
    return db


def redeem(
    db: sqlite3.Connection,
    token: str,
    new_password_hash: str,
    clock: Callable[[], int],
) -> bool:
    # The caller has already enforced password policy and computed its verifier.
    token_digest = digest(token)
    db.execute("BEGIN IMMEDIATE")
    try:
        now = clock()  # Read server time AFTER acquiring the write transaction.
        row = db.execute(
            "SELECT account_id FROM resets WHERE digest = ? AND expires_at > ?",
            (token_digest, now),
        ).fetchone()
        if row is None:
            db.execute("ROLLBACK")
            return False
        account_id = int(row[0])
        db.execute(
            "UPDATE accounts SET password_hash = ? WHERE id = ?",
            (new_password_hash, account_id),
        )
        # Delete every outstanding reset for this account, including this one.
        db.execute("DELETE FROM resets WHERE account_id = ?", (account_id,))
        db.execute("DELETE FROM sessions WHERE account_id = ?", (account_id,))
        db.execute("COMMIT")
        return True
    except Exception:
        if db.in_transaction:
            db.execute("ROLLBACK")
        raise


def demo() -> None:
    db = make_database()
    token = secrets.token_urlsafe(32)
    sibling = secrets.token_urlsafe(32)
    db.executemany(
        "INSERT INTO resets VALUES (?, 7, 1900)",
        [(digest(token),), (digest(sibling),)],
    )
    print("at expiry:", redeem(db, token, "verifier-after", lambda: 1900))
    print("unknown:", redeem(db, "unknown-token", "verifier-after", lambda: 1800))

    # Inject a failure AFTER the password UPDATE, while deleting reset rows.
    db.executescript("""
        CREATE TRIGGER fail_delete BEFORE DELETE ON resets
        BEGIN
            SELECT RAISE(ABORT, 'injected failure');
        END;
    """)
    try:
        redeem(db, token, "verifier-after", lambda: 1800)
    except sqlite3.IntegrityError:
        print("injected failure: rolled back")
    print("password:", db.execute("SELECT password_hash FROM accounts").fetchone()[0])
    print("links:", db.execute("SELECT count(*) FROM resets").fetchone()[0])
    print("sessions:", db.execute("SELECT count(*) FROM sessions").fetchone()[0])
    db.execute("DROP TRIGGER fail_delete")

    print("first:", redeem(db, token, "verifier-after", lambda: 1800))
    print("replay:", redeem(db, token, "verifier-again", lambda: 1800))
    print("sibling:", redeem(db, sibling, "verifier-again", lambda: 1800))
    print("password:", db.execute("SELECT password_hash FROM accounts").fetchone()[0])
    print("sessions:", db.execute("SELECT count(*) FROM sessions").fetchone()[0])
    db.close()


if __name__ == "__main__":
    demo()
