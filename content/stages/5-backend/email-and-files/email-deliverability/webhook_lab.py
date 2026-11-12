"""Offline webhook boundary using a lesson-only HMAC protocol and SQLite.

This is not a provider adapter or a public HTTP server. Each fixture describes
one recipient. A real adapter must implement its provider's authentication,
batching, identifiers, and event semantics before applying this policy.
"""

import hashlib
import hmac
import json
import sqlite3


def connect() -> sqlite3.Connection:
    db = sqlite3.connect(":memory:")
    db.executescript("""
        CREATE TABLE sent (
            message TEXT NOT NULL,
            recipient TEXT NOT NULL,
            PRIMARY KEY (message, recipient)
        );
        CREATE TABLE events (
            event_id TEXT PRIMARY KEY,
            message TEXT NOT NULL,
            recipient TEXT NOT NULL,
            kind TEXT NOT NULL,
            payload BLOB NOT NULL
        );
        CREATE TABLE suppressed (
            recipient TEXT PRIMARY KEY
        );
        INSERT INTO sent VALUES ('m-7', 'ada@example.test');
    """)
    return db


def signature(raw: bytes, timestamp: int, secret: bytes) -> str:
    signed = str(timestamp).encode("ascii") + b"." + raw
    return hmac.new(secret, signed, hashlib.sha256).hexdigest()


def receive(
    db: sqlite3.Connection,
    raw: bytes,
    timestamp: int,
    supplied_signature: str,
    secret: bytes,
    now: int,
) -> str:
    if len(raw) > 4096:
        raise ValueError("body too large")
    expected = signature(raw, timestamp, secret)
    if not hmac.compare_digest(expected, supplied_signature):
        raise ValueError("bad signature")
    if abs(now - timestamp) > 300:
        raise ValueError("stale request")

    data = json.loads(raw)
    fields = ("event_id", "message", "recipient", "kind")
    if not isinstance(data, dict) or any(
        not isinstance(data.get(name), str) or not 1 <= len(data[name]) <= 320
        for name in fields
    ):
        raise ValueError("invalid event")
    event_id, message, recipient, kind = (data[name] for name in fields)

    # One commit covers both the deduplication record and its policy effect.
    with db:
        if db.execute(
            "SELECT 1 FROM sent WHERE message = ? AND recipient = ?",
            (message, recipient),
        ).fetchone() is None:
            raise ValueError("unknown message or recipient")
        prior = db.execute(
            "SELECT payload FROM events WHERE event_id = ?", (event_id,)
        ).fetchone()
        if prior is not None:
            if prior[0] != raw:
                raise ValueError("event ID reused with different payload")
            return "duplicate"
        db.execute(
            "INSERT INTO events VALUES (?, ?, ?, ?, ?)",
            (event_id, message, recipient, kind, raw),
        )
        if kind in {"hard_bounce", "complaint"}:
            db.execute(
                "INSERT INTO suppressed VALUES (?) ON CONFLICT DO NOTHING",
                (recipient,),
            )
    return "recorded"


def may_send(db: sqlite3.Connection, recipient: str) -> bool:
    return db.execute(
        "SELECT 1 FROM suppressed WHERE recipient = ?", (recipient,)
    ).fetchone() is None


def fixture(event_id: str, kind: str) -> bytes:
    return json.dumps({
        "event_id": event_id,
        "message": "m-7",
        "recipient": "ada@example.test",
        "kind": kind,
    }, sort_keys=True).encode("utf-8")


def main() -> None:
    # Fixed fixtures make the demonstration reproducible, not deployable.
    secret = b"lesson-only-secret"
    now = 1_800_000_000
    db = connect()
    try:
        for event_id, kind in (
            ("e-2", "hard_bounce"),
            ("e-2", "hard_bounce"),
            ("e-1", "delivered"),
        ):
            raw = fixture(event_id, kind)
            result = receive(db, raw, now, signature(raw, now, secret), secret, now)
            print(event_id, result)
        raw = fixture("e-3", "complaint")
        try:
            receive(db, raw, now, "0" * 64, secret, now)
        except ValueError as error:
            print("rejected:", error)
        print("events:", db.execute("SELECT COUNT(*) FROM events").fetchone()[0])
        print("may send:", may_send(db, "ada@example.test"))
    finally:
        db.close()


if __name__ == "__main__":
    main()
