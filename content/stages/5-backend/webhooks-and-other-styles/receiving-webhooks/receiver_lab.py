"""Offline webhook receiver lab for CPython 3.13; no HTTP server or credentials."""

import hmac
import json
import re
import sqlite3
from pathlib import Path
from tempfile import TemporaryDirectory

SECRET = b"public-demo-secret-never-use-in-production"
SOURCE = "demo:shop-a"  # Configured by the endpoint, never taken from the body.
NOW = 1_800_000_000
WINDOW = 300
MAX_BODY = 16_384


def sign(raw: bytes, sent_at: str) -> str:
    message = sent_at.encode("ascii") + b"." + raw
    return hmac.new(SECRET, message, "sha256").hexdigest()


def verify(raw: bytes, sent_at: str, signature: str, now: int) -> bool:
    if len(raw) > MAX_BODY:
        return False
    if not re.fullmatch(r"[0-9]{10}", sent_at):
        return False
    if not re.fullmatch(r"[0-9a-f]{64}", signature):
        return False
    if abs(now - int(sent_at)) > WINDOW:
        return False
    return hmac.compare_digest(sign(raw, sent_at), signature)


def open_db(path: str) -> sqlite3.Connection:
    db = sqlite3.connect(path, autocommit=True)
    db.executescript("""
        CREATE TABLE IF NOT EXISTS inbox (
            source TEXT NOT NULL,
            event_id TEXT NOT NULL,
            order_id TEXT NOT NULL,
            raw BLOB NOT NULL,
            state TEXT NOT NULL DEFAULT 'pending',
            PRIMARY KEY (source, event_id)
        );
        CREATE TABLE IF NOT EXISTS orders (
            source TEXT NOT NULL,
            order_id TEXT NOT NULL,
            paid INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY (source, order_id)
        );
    """)
    db.execute(
        "INSERT INTO orders(source, order_id) VALUES (?, ?) "
        "ON CONFLICT(source, order_id) DO NOTHING",
        (SOURCE, "ord_7"),
    )
    return db


def receive(
    db: sqlite3.Connection, raw: bytes, sent_at: str,
    signature: str, now: int,
) -> tuple[int, str]:
    if len(raw) > MAX_BODY:
        return 413, "too large"
    if not verify(raw, sent_at, signature, now):
        return 401, "rejected"
    try:
        event = json.loads(raw)
    except (ValueError, RecursionError):  # UnicodeDecodeError is a ValueError
        return 400, "bad JSON"
    if not isinstance(event, dict) or set(event) != {"id", "type", "order_id"}:
        return 400, "bad shape"
    if not all(isinstance(v, str) and 0 < len(v) <= 100 for v in event.values()):
        return 400, "bad fields"
    if event["type"] != "order.paid":
        return 200, "ignored"
    try:
        db.execute("BEGIN IMMEDIATE")
        inserted = db.execute(
            "INSERT INTO inbox(source, event_id, order_id, raw) VALUES (?, ?, ?, ?) "
            "ON CONFLICT(source, event_id) DO NOTHING",
            (SOURCE, event["id"], event["order_id"], raw),
        ).rowcount
        db.execute("COMMIT")  # The acknowledgment comes after this succeeds.
    except sqlite3.Error:
        if db.in_transaction:
            db.execute("ROLLBACK")
        return 503, "storage unavailable"
    return (202, "accepted") if inserted else (200, "duplicate")


def work_once(db: sqlite3.Connection, crash: bool = False) -> str:
    db.execute("BEGIN IMMEDIATE")
    try:
        row = db.execute(
            "SELECT source, event_id, order_id FROM inbox "
            "WHERE state = 'pending' ORDER BY source, event_id LIMIT 1"
        ).fetchone()
        if row is None:
            db.execute("COMMIT")
            return "idle"
        source, event_id, order_id = row
        changed = db.execute(
            "UPDATE orders SET paid = 1 WHERE source = ? AND order_id = ?",
            (source, order_id),
        ).rowcount
        if not changed:
            raise ValueError("unknown order: keep the event pending")
        if crash:
            raise RuntimeError("simulated crash before commit")
        db.execute(
            "UPDATE inbox SET state = 'done' WHERE source = ? AND event_id = ?",
            (source, event_id),
        )
        db.execute("COMMIT")
        return "done"
    except Exception:
        if db.in_transaction:
            db.execute("ROLLBACK")
        raise


def demo() -> None:
    raw = b'{"id":"evt_9","type":"order.paid","order_id":"ord_7"}'
    sent_at = str(NOW)
    signature = sign(raw, sent_at)
    # Scratch files stay beside this script and are removed on exit.
    with TemporaryDirectory(dir=Path(__file__).resolve().parent) as directory:
        path = str(Path(directory) / "inbox.sqlite3")
        db = open_db(path)
        print("first:", receive(db, raw, sent_at, signature, NOW))
        db.close()
        db = open_db(path)
        print("after restart:", receive(db, raw, sent_at, signature, NOW + 1))
        try:
            work_once(db, crash=True)
        except RuntimeError:
            print("worker: rolled back")
        print("paid before retry:", db.execute("SELECT paid FROM orders").fetchone()[0])
        print("worker retry:", work_once(db))
        print("worker again:", work_once(db))
        print("paid after retry:", db.execute("SELECT paid FROM orders").fetchone()[0])
        print("stale:", receive(db, raw, sent_at, signature, NOW + WINDOW + 1))
        print("fresh retry:", receive(db, raw, str(NOW + 301), sign(raw, str(NOW + 301)), NOW + 301))
        print("tampered:", receive(db, raw + b" ", sent_at, signature, NOW))
        db.close()


if __name__ == "__main__":
    demo()
