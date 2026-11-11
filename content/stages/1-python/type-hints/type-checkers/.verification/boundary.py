from typing import Any


def legacy_count() -> Any:
    return "4"


def read_count() -> int:
    raw: object = legacy_count()
    if not isinstance(raw, str):
        raise TypeError("count must be text")
    count = int(raw)
    if count < 0:
        raise ValueError("count must be nonnegative")
    return count


print(read_count() * 2)
