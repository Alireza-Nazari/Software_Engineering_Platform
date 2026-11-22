from delivery_pb2 import Delivery

message = Delivery(delivery_id="D7")
wire: bytes = message.SerializeToString()
received = Delivery.FromString(wire)
print(wire.hex(" "))
print(received.delivery_id)
print(received == message, received is message)
