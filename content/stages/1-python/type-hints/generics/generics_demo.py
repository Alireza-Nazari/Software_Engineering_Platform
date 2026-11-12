"""Runnable examples and type-checking fixtures for the generics lesson."""

from collections.abc import Callable, Sequence
from typing import Generic, TypeVar, assert_type

T = TypeVar("T")
U = TypeVar("U")
Text = TypeVar("Text", str, bytes)


def echo(value: T) -> T:
    return value


def first(items: Sequence[T]) -> T:
    if not items:
        raise ValueError("first requires at least one item")
    return items[0]


def join_same(left: Text, right: Text) -> Text:
    return left + right


class Slot(Generic[T]):
    def __init__(self, value: T) -> None:
        self._value = value

    def get(self) -> T:
        return self._value

    def put(self, value: T) -> None:
        self._value = value


def convert_all(items: Sequence[T], convert: Callable[[T], U]) -> list[U]:
    return [convert(item) for item in items]


def parse_count(text: str) -> int:
    return int(text.strip())


if __name__ == "__main__":
    number = echo(7)
    label = first(["ready", "waiting"])
    counts = Slot[int](2)
    counts.put(3)
    totals = convert_all([" 12 ", "7", "0"], parse_count)
    assert_type(number, int)
    assert_type(label, str)
    assert_type(counts.get(), int)
    assert_type(totals, list[int])
    print(number, label, counts.get())
    print(join_same("type", "safe"))
    print(totals, sum(totals))
