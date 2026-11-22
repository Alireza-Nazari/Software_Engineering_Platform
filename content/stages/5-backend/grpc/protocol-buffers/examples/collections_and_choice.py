from delivery_pb2 import Delivery, Parcel, Priority, PRIORITY_URGENT

message = Delivery(priority=PRIORITY_URGENT)
message.labels.extend(["fragile", "fragile"])
message.parcels.add(sku="MUG", quantity=2)
spare = Parcel(sku="BOX", quantity=1)
message.parcels.append(spare)
spare.quantity = 9
try:
    message.labels = ["express"]  # type: ignore[assignment]
except AttributeError:
    print("labels cannot be assigned")
print(Priority.Name(message.priority))
print(list(message.labels))
print([(p.sku, p.quantity) for p in message.parcels])
print(message.WhichOneof("destination"))
message.street_address = "12 Oak St"
message.locker_id = "L4"
print(message.WhichOneof("destination"), repr(message.street_address))
message.locker_id = ""
print(message.WhichOneof("destination"), message.HasField("locker_id"))
