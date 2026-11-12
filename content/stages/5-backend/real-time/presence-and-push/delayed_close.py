"""Reproduce a delayed-close bug and preserve a replacement connection."""

slots: dict[str, tuple[str, int]] = {"laptop": ("c2", 60)}
old_connection = "c1"

broken = slots.copy()
broken.pop("laptop", None)  # BUG: ignores which connection closed.
print("buggy:", broken)


def close_if_current(device: str, connection: str) -> None:
    record = slots.get(device)
    if record is not None and record[0] == connection:
        del slots[device]


close_if_current("laptop", old_connection)
print("fixed:", slots)
close_if_current("laptop", "c2")
print("current close:", slots)
