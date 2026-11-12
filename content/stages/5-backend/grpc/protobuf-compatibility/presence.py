from schema_lab import message_type

fields = [("id", 1, "int32"), ("priority", 2, "int32")]
Explicit = message_type(fields, optional=("priority",))
Implicit = message_type(fields)
absent = Explicit(id=7)
zero = Explicit(id=7, priority=0)
print("absent:", absent.priority, absent.HasField("priority"))
print("zero:", zero.priority, zero.HasField("priority"))
relay = Implicit.FromString(zero.SerializeToString())
returned = Explicit.FromString(relay.SerializeToString())
print("after implicit relay:", returned.priority, returned.HasField("priority"))
