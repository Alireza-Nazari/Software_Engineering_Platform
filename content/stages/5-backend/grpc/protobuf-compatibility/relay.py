from google.protobuf import json_format
from schema_lab import message_type

V1 = message_type([("id", 1, "int32")])
V2 = message_type([("id", 1, "int32"), ("priority", 2, "int32")])
wire = V2(id=7, priority=2).SerializeToString()
relay = V1.FromString(wire)
print("binary:", V2.FromString(relay.SerializeToString()).priority)
rebuilt = V1(id=relay.id)
print("rebuilt:", V2.FromString(rebuilt.SerializeToString()).priority)
converted = json_format.Parse(json_format.MessageToJson(relay), V1())
print("JSON:", V2.FromString(converted.SerializeToString()).priority)
copied = V1()
copied.CopyFrom(relay)
print("CopyFrom:", V2.FromString(copied.SerializeToString()).priority)
