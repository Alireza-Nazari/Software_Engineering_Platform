from datetime import timezone

from delivery_pb2 import Delivery

message = Delivery()
print("before:", message.HasField("created_at"))
print("default read:", message.created_at.ToJsonString())
print("after read:", message.HasField("created_at"))
message.created_at.seconds = 0
received = Delivery.FromString(message.SerializeToString())
print("after assignment:", received.HasField("created_at"))
print(received.created_at.ToDatetime(tzinfo=timezone.utc).isoformat())
