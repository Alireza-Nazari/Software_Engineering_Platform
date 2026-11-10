checkpoint = 0
sink: dict[int, int] = {}

def consume(position: int, fail: bool) -> None:
    global checkpoint
    if position <= checkpoint:
        return
    checkpoint = position  # BUG: promises an effect that has not happened.
    if fail:
        raise RuntimeError("destination unavailable")
    sink[7] = 1350

try:
    consume(1, fail=True)
except RuntimeError:
    print("write failed")
consume(1, fail=False)
print("checkpoint:", checkpoint, "sink:", sink)
