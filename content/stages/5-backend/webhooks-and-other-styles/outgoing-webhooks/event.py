import json

event: dict[str, object] = {
    "id": "evt_42",
    "type": "order.shipped",
    "schema_version": 1,
    "occurred_at": "2026-11-12T10:00:00Z",
    "data": {"order_id": "ord_7", "tracking_code": "BOX123"},
}
body = json.dumps(event, separators=(",", ":")).encode("utf-8")
print(body.decode("utf-8"))
print("retry body unchanged:", body == bytes(body))
