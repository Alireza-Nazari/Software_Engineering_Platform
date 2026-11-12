import hmac
import json
import sqlite3


def sign(secret: bytes, timestamp: int, body: bytes) -> str:
    message = str(timestamp).encode("ascii") + b"." + body
    return hmac.new(secret, message, "sha256").hexdigest()


sender = sqlite3.connect(":memory:")
receiver = sqlite3.connect(":memory:")
sender.executescript("""
CREATE TABLE orders (id TEXT PRIMARY KEY, state TEXT NOT NULL);
INSERT INTO orders VALUES ('ord_7', 'packed');
CREATE TABLE deliveries (
    subscription TEXT, event_id TEXT, body BLOB NOT NULL,
    state TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (subscription, event_id)
);
""")
receiver.executescript("""
CREATE TABLE receipts (
    subscription TEXT, event_id TEXT,
    PRIMARY KEY (subscription, event_id)
);
CREATE TABLE notices (order_id TEXT NOT NULL);
""")
secret = b"demo-only-secret-never-use-in-production"
event: dict[str, object] = {
    "id": "evt_42", "type": "order.shipped", "schema_version": 1,
    "occurred_at": "2026-11-12T10:00:00Z",
    "data": {"order_id": "ord_7", "tracking_code": "BOX123"},
}
body = json.dumps(event, separators=(",", ":")).encode("utf-8")
# One local transaction saves both the business change and delivery intent.
with sender:
    sender.execute("UPDATE orders SET state='shipped' WHERE id='ord_7'")
    sender.execute(
        "INSERT INTO deliveries VALUES (?, ?, ?, 'pending', 0)",
        ("sub_A", "evt_42", body),
    )


def fake_post(subscription: str, payload: bytes, timestamp: int,
              signature: str, lose_reply: bool) -> int | None:
    # This assertion checks the lab wiring; it is not a public HTTP verifier.
    assert hmac.compare_digest(signature, sign(secret, timestamp, payload))
    received = json.loads(payload)
    with receiver:
        cursor = receiver.execute(
            "INSERT OR IGNORE INTO receipts VALUES (?, ?)",
            (subscription, received["id"]),
        )
        if cursor.rowcount == 1:
            receiver.execute(
                "INSERT INTO notices VALUES (?)", (received["data"]["order_id"],)
            )
    return None if lose_reply else 204


def show(label: str) -> None:
    state, attempts = sender.execute(
        "SELECT state, attempts FROM deliveries"
    ).fetchone()
    notices = receiver.execute("SELECT COUNT(*) FROM notices").fetchone()[0]
    print(f"{label:<28} state={state:<9} attempts={attempts} notices={notices}")


show("1. committed")
for attempt in (1, 2):
    row = sender.execute(
        "SELECT subscription, event_id, body FROM deliveries "
        "WHERE state IN ('pending', 'waiting')"
    ).fetchone()
    if row is None:
        break
    subscription, event_id, payload = row
    timestamp = 1794477600 + (attempt - 1) * 60
    # Claim: count the attempt before sending, so a crash cannot hide it.
    with sender:
        sender.execute(
            "UPDATE deliveries SET state='sending', attempts=attempts+1 "
            "WHERE subscription=? AND event_id=?", (subscription, event_id),
        )
    show(f"claimed for attempt {attempt}")
    status = fake_post(
        subscription, payload, timestamp, sign(secret, timestamp, payload),
        lose_reply=attempt == 1,
    )
    # No answer (None) is recorded as 'waiting', not as failure.
    new_state = "delivered" if status == 204 else "waiting"
    with sender:
        sender.execute(
            "UPDATE deliveries SET state=? WHERE subscription=? AND event_id=?",
            (new_state, subscription, event_id),
        )
    show(f"attempt {attempt} observed {status}")

print("business effects:", receiver.execute("SELECT COUNT(*) FROM notices").fetchone()[0])
sender.close()
receiver.close()
