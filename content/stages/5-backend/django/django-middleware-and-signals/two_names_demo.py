"""The same file imported under two names makes two function objects."""

import importlib.util
from types import ModuleType

from django.dispatch import Signal


def load_as(name: str) -> ModuleType:
    spec = importlib.util.spec_from_file_location(name, "hooks.py")
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def main() -> None:
    first, second = load_as("hooks_a"), load_as("hooks_b")
    print("same function object:", first.on_ping is second.on_ping)
    for uid in (None, "demo.on_ping"):
        signal = Signal()
        calls: list[str] = []
        first.CALLS, second.CALLS = calls, calls  # one shared list to count
        first.register(signal, uid)
        first.register(signal, uid)  # same function again
        print("uid:", uid, "| connections after same function twice:", len(signal.receivers))
        second.register(signal, uid)  # equal function from another module object
        signal.send(sender=main)
        print("uid:", uid, "| receiver calls for one send:", len(calls))


if __name__ == "__main__":
    main()
