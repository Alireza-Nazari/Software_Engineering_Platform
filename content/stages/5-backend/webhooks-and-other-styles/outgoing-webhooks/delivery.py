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


for attempt in (1, 2):
    row = sender.execute(
        "SELECT subscription, event_id, body FROM deliveries WHERE state='pending'"
    ).fetchone()
    if row is None:
        break
    subscription, event_id, payload = row
    timestamp = 1794477600 + (attempt - 1) * 60
    with sender:
        sender.execute(
            "UPDATE deliveries SET attempts=attempts+1 "
            "WHERE subscription=? AND event_id=?", (subscription, event_id),
        )
    status = fake_post(
        subscription, payload, timestamp, sign(secret, timestamp, payload),
        lose_reply=attempt == 1,
    )
    if status == 204:
        with sender:
            sender.execute(
                "UPDATE deliveries SET state='delivered' "
                "WHERE subscription=? AND event_id=?", (subscription, event_id),
            )
    print(f"attempt={attempt} event={event_id} status={status}")

print("delivery:", sender.execute(
    "SELECT event_id, state, attempts FROM deliveries"
).fetchone())
print("business effects:", receiver.execute("SELECT COUNT(*) FROM notices").fetchone()[0])
sender.close()
receiver.close()
