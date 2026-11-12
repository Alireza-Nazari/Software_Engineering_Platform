import json
import sqlite3

event: dict[str, object] = {
    "id": "evt_42",
    "type": "order.shipped",
    "schema_version": 1,
    "occurred_at": "2026-11-12T10:00:00Z",
    "data": {"order_id": "ord_7", "tracking_code": "BOX123"},
}
body = json.dumps(event, separators=(",", ":")).encode("utf-8")
print(body.decode("utf-8"))

# Store the bytes, as an outbox row would, then read them back for a "retry".
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE deliveries (event_id TEXT PRIMARY KEY, body BLOB NOT NULL)")
db.execute("INSERT INTO deliveries VALUES (?, ?)", ("evt_42", body))
stored = db.execute("SELECT body FROM deliveries").fetchone()[0]
print("stored copy identical:", stored == body)

# Rebuilding the dict with keys in another order gives different bytes.
shuffled = dict(reversed(list(event.items())))
rebuilt = json.dumps(shuffled, separators=(",", ":")).encode("utf-8")
print("same event:", json.loads(rebuilt) == event)
print("rebuilt bytes identical:", rebuilt == body)
print("stored bytes still identical:", stored == body)
db.close()
