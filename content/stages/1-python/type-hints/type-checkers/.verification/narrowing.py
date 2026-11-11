from typing import TYPE_CHECKING, reveal_type


def label(value: int | None) -> str:
    if TYPE_CHECKING:
        reveal_type(value)
    if value is None:
        return "missing"
    if TYPE_CHECKING:
        reveal_type(value)
    return f"count={value + 1}"


print(label(None))
print(label(4))
