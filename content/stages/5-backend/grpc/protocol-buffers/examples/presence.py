from delivery_pb2 import Delivery

message = Delivery()
print(message.retry_limit, message.HasField("retry_limit"))
message.retry_limit = 0
print(message.retry_limit, message.HasField("retry_limit"))
print(message.SerializeToString().hex(" "))
message.ClearField("retry_limit")
print(message.retry_limit, message.HasField("retry_limit"))
message.insured = False
print("implicit bytes:", len(message.SerializeToString()))
try:
    message.HasField("insured")
except ValueError:
    print("insured has no explicit presence")
