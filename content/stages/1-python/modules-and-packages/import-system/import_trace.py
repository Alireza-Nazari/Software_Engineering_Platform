"""Run in a fresh interpreter to observe the module cache."""

import sys

print("before:", "shelf" in sys.modules)
import shelf
import shelf as other

shelf.items.append("pencil")
print("same:", shelf is other)
print("cached:", sys.modules["shelf"] is shelf)
print("items:", other.items)
del shelf
import shelf

print("after del:", shelf is other)
