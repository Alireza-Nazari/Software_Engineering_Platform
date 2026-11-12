from schema_lab import message_type

V2 = message_type([("id", 1, "int32"), ("priority", 2, "int32")])
Bad = message_type([("id", 1, "int32"), ("retry_count", 2, "int32")])
wire = V2(id=7, priority=2).SerializeToString()
print("reused number:", Bad.FromString(wire).retry_count)
