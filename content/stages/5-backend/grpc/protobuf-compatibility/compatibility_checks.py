from schema_lab import message_type

V1 = message_type([("id", 1, "int32")])
V2 = message_type(
    [("id", 1, "int32"), ("priority", 2, "int32")], optional=("priority",)
)


def forward(data: bytes) -> bytes:
    parcel = V1.FromString(data)
    parcel.id += 1
    forwarded: bytes = parcel.SerializeToString()
    return forwarded


def check_compatibility() -> None:
    old = V1(id=7).SerializeToString()
    new = V2(id=7, priority=2).SerializeToString()
    assert V2.FromString(old).priority == 0, "old writer default changed"
    assert V1.FromString(new).id == 7, "old reader lost id"
    for sent in (V2(id=7), V2(id=7, priority=0), V2(id=7, priority=2)):
        returned = V2.FromString(forward(sent.SerializeToString()))
        assert returned.id == 8, "relay did not update id"
        assert returned.priority == sent.priority, "relay changed priority"
        assert returned.HasField("priority") == sent.HasField("priority"), (
            "relay changed priority presence"
        )
    print("compatibility checks: passed (absent, zero, nonzero)")


if __name__ == "__main__":
    check_compatibility()
