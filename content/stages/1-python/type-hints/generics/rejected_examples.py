"""Deliberate type errors: check with mypy; do not run this file."""

from generics_demo import Slot, first, join_same

counts = Slot[int](2)
counts.put("three")
word: int = first(["ready"])
mixed = join_same("a", b"b")
wide: Slot[object] = counts
