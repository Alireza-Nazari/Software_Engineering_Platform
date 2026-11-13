"""Offline payment-state model; no network, credentials, or real money."""

import sqlite3
from dataclasses import dataclass


@dataclass(frozen=True)
class VerifiedSuccess:
    event_id: str
    intent_id: str
    amount_received: int
    currency: str


def database() -> sqlite3.Connection:
    db = sqlite3.connect(":memory:", autocommit=False)
    db.execute(
        "CREATE TABLE orders (id TEXT PRIMARY KEY, intent_id TEXT UNIQUE, "
        "amount INTEGER, currency TEXT, state TEXT)"
    )
    db.execute("CREATE TABLE seen (event_id TEXT PRIMARY KEY)")
    db.execute("CREATE TABLE needs_review (event_id TEXT PRIMARY KEY, reason TEXT)")
    db.execute("CREATE TABLE outbox (order_id TEXT PRIMARY KEY, action TEXT)")
    db.execute(
        "INSERT INTO orders VALUES (?, ?, ?, ?, ?)",
        ("order-42", "pi_demo", 2500, "usd", "pending"),
    )
    db.commit()
    return db


def apply_success(
    db: sqlite3.Connection, event: VerifiedSuccess, *, crash: bool = False
) -> str:
    # Input comes from a verified success event for our one test account.
    with db:
        inserted = db.execute(
            "INSERT INTO seen VALUES (?) ON CONFLICT(event_id) DO NOTHING",
            (event.event_id,),
        )
        if inserted.rowcount == 0:
            return "duplicate event"
        row = db.execute(
            "SELECT id, amount, currency, state FROM orders WHERE intent_id = ?",
            (event.intent_id,),
        ).fetchone()
        if row is None:
            db.execute(
                "INSERT INTO needs_review VALUES (?, ?) ON CONFLICT(event_id) DO NOTHING",
                (event.event_id, "unknown intent"),
            )
            return "held for review"
        order_id, amount, currency, state = row
        if (event.amount_received, event.currency) != (amount, currency):
            db.execute(
                "INSERT INTO needs_review VALUES (?, ?) ON CONFLICT(event_id) DO NOTHING",
                (event.event_id, "payment mismatch"),
            )
            return "held for review"
        if state == "paid":
            return "already paid"
        updated = db.execute(
            "UPDATE orders SET state = 'paid' WHERE id = ? AND state = 'pending'",
            (order_id,),
        )
        if updated.rowcount != 1:
            raise ValueError("unexpected order state")
        if crash:
            raise RuntimeError("simulated interruption")
        db.execute("INSERT INTO outbox VALUES (?, ?)", (order_id, "fulfill"))
        return "paid and queued"


def main() -> None:
    db = database()
    print(apply_success(db, VerifiedSuccess("evt-4", "pi_demo", 1, "usd")))
    event = VerifiedSuccess("evt-1", "pi_demo", 2500, "usd")
    try:
        apply_success(db, event, crash=True)
    except RuntimeError:
        print("interrupted: rolled back")
    print("after crash:", db.execute("SELECT state FROM orders").fetchone()[0])
    print(apply_success(db, event))
    print(apply_success(db, event))
    print(apply_success(db, VerifiedSuccess("evt-2", "pi_demo", 2500, "usd")))
    print("fulfillments queued:", db.execute("SELECT COUNT(*) FROM outbox").fetchone()[0])
    print(apply_success(db, VerifiedSuccess("evt-3", "pi_other", 2500, "usd")))
    print("needs review:", db.execute("SELECT COUNT(*) FROM needs_review").fetchone()[0])
    db.close()


if __name__ == "__main__":
    main()
