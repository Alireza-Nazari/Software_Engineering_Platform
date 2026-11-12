"""Replay a delayed close: a buggy handler and a fixed handler."""

Slots = dict[str, str]  # device slot -> current connection ID

events = [("connect", "c1"), ("connect", "c2"), ("close", "c1")]


def apply_buggy(slots: Slots, kind: str, connection: str) -> None:
    if kind == "connect":
        slots["laptop"] = connection
    else:
        slots.pop("laptop", None)  # BUG: ignores which connection closed.


def apply_fixed(slots: Slots, kind: str, connection: str) -> None:
    if kind == "connect":
        slots["laptop"] = connection
    elif slots.get("laptop") == connection:  # only the current owner may close
        del slots["laptop"]


for name, handler in [("buggy", apply_buggy), ("fixed", apply_fixed)]:
    slots: Slots = {}
    for kind, connection in events:
        handler(slots, kind, connection)
        print(f"{name}: {kind} {connection} -> {slots}")

# The fixed handler still cleans up when the current connection closes.
final: Slots = {}
for kind, connection in events + [("close", "c2")]:
    apply_fixed(final, kind, connection)
print("current close:", final)
