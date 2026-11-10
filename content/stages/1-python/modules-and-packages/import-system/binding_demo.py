"""Contrast shared objects with independently bound names."""

import shelf
from shelf import items, limit

shelf.items.append("pen")
shelf.limit = 5
print(items, limit, shelf.limit)
shelf.items = ["book"]
print(items, shelf.items)
