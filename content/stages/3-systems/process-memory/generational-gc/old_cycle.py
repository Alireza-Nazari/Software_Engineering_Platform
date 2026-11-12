"""Observe an old cycle on GIL-enabled CPython 3.13.1."""

import gc
import weakref


class Node:
    def __init__(self) -> None:
        self.link: Node | None = None


was_enabled = gc.isenabled()
gc.disable()
try:
    gc.collect(2)
    node = Node()
    node.link = node
    watch = weakref.ref(node)
    gc.collect(0)
    gc.collect(1)
    del node
    gc.collect(0)
    print("After young collection:", watch() is not None)
    gc.collect(2)
    print("After full collection:", watch() is not None)
finally:
    if was_enabled:
        gc.enable()
