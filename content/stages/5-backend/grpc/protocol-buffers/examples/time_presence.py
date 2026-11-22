from datetime import timezone

from delivery_pb2 import Delivery
from google.protobuf.timestamp_pb2 import Timestamp

message = Delivery()
print("before:", message.HasField("created_at"))
print("default read:", message.created_at.ToJsonString())
print("after read:", message.HasField("created_at"))
message.created_at.seconds = 0
received = Delivery.FromString(message.SerializeToString())
print("after assignment:", received.HasField("created_at"))
print(received.created_at.ToDatetime(tzinfo=timezone.utc).isoformat())

ambiguous = "01/02/26 03:04"  # January 2 or 1 February? Which zone?
precise = Timestamp()
precise.FromJsonString("2026-01-02T03:04:05Z")
print("string:", ambiguous, "| timestamp seconds:", precise.seconds)
