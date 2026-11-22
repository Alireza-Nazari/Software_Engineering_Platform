from delivery_pb2 import Delivery, PRIORITY_URGENT

print("enum:", Delivery(priority=PRIORITY_URGENT).SerializeToString().hex(" "))
print("labels:", Delivery(labels=["A", "A"]).SerializeToString().hex(" "))
street: bytes = Delivery(street_address="S").SerializeToString()
locker: bytes = Delivery(locker_id="L").SerializeToString()
for payload in (street + locker, locker + street):
    received = Delivery.FromString(payload)
    print(payload.hex(" "), received.WhichOneof("destination"))
