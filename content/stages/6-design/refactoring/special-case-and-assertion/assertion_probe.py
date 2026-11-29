"""Deliberately buggy example: compare normal execution with python3 -O."""

recorded: list[str] = []


def record_ticket() -> bool:
    recorded.append("ticket")
    return True


assert record_ticket(), "recording failed"  # BUG: required work inside assert.
print("Recorded:", len(recorded))
