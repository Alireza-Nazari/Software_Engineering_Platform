from __future__ import annotations

import gc
import weakref


class Node:
    def __init__(self) -> None:
        self.peer: Node | None = None

was_enabled = gc.isenabled()
gc.disable()
try:
    left = Node()
    right = Node()
    left.peer = right
    right.peer = left
    watch = weakref.ref(left)
    del left, right
    print("Alive before collection:", watch() is not None)
    gc.collect()
    print("Alive after collection:", watch() is not None)
finally:
    if was_enabled:
        gc.enable()
