from schema_lab import message_type

V1 = message_type([("id", 1, "int32")])
V2 = message_type([("id", 1, "int32"), ("priority", 2, "int32")])
old_bytes = V1(id=7).SerializeToString()
new_bytes = V2(id=7, priority=2).SerializeToString()
print("old -> new:", V2.FromString(old_bytes).priority)
print("new -> old:", V1.FromString(new_bytes).id)
print("bytes:", new_bytes.hex(" "))
