from datetime import datetime, timedelta, timezone

from delivery_pb2 import Delivery, PRIORITY_NORMAL, PRIORITY_URGENT
from google.protobuf.duration_pb2 import Duration
from google.protobuf.timestamp_pb2 import Timestamp


def problems(message: Delivery) -> list[str]:
    errors: list[str] = []
    if not message.delivery_id.strip():
        errors.append("delivery_id is empty")
    if message.priority not in (PRIORITY_NORMAL, PRIORITY_URGENT):
        errors.append("priority is unsupported")
    destination = message.WhichOneof("destination")
    if destination is None:
        errors.append("destination is missing")
    elif not str(getattr(message, destination)).strip():
        errors.append("destination is empty")
    if not message.parcels or any(
        not parcel.sku.strip() or parcel.quantity == 0
        for parcel in message.parcels
    ):
        errors.append("parcels need a SKU and positive quantity")
    if message.HasField("retry_limit") and message.retry_limit > 5:
        errors.append("retry_limit exceeds 5")
    if not message.HasField("created_at"):
        errors.append("created_at is missing")
    else:
        try:
            message.created_at.ToJsonString()
        except ValueError:
            errors.append("created_at is invalid")
    if not message.HasField("retention"):
        errors.append("retention is missing")
    else:
        try:
            message.retention.ToJsonString()
            retention_ns = message.retention.seconds * 1_000_000_000 + message.retention.nanos
            if not 0 < retention_ns <= 7 * 24 * 60 * 60 * 1_000_000_000:
                errors.append("retention must be positive and at most 7 days")
        except ValueError:
            errors.append("retention is invalid")
    return errors


if __name__ == "__main__":
    message = Delivery(
        delivery_id="D7", priority=PRIORITY_NORMAL,
        locker_id="L4", retry_limit=0,
    )
    message.parcels.add(sku="MUG", quantity=2)
    message.parcels.add(sku="BOX", quantity=1)
    created = Timestamp()
    created.FromDatetime(datetime(2026, 1, 2, 3, 4, 5, tzinfo=timezone.utc))
    message.created_at.CopyFrom(created)
    retention = Duration()
    retention.FromTimedelta(timedelta(hours=2))
    message.retention.CopyFrom(retention)
    received = Delivery.FromString(message.SerializeToString())
    print(received.created_at.ToJsonString())
    print(received.retention.ToJsonString())
    print("parcels:", [(p.sku, p.quantity) for p in received.parcels])
    print("valid:", problems(received))
    received.locker_id = ""
    received.priority = 99  # type: ignore[assignment]  # Simulate a newer writer.
    print("invalid:", problems(received))
