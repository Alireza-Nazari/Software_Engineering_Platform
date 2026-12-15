"""Inspect source knowledge and the runtime receiver in a fresh process."""
import sys

import core


def main() -> None:
    print("After importing core, adapters loaded:", "adapters" in sys.modules)

    # This outer inspection program selects an implementation, just like startup.
    from adapters import MemoryStore

    store: core.BookingStore = MemoryStore()
    print("Contract owner:", core.book.__annotations__["store"].__module__)
    print("Runtime receiver:", type(store).__name__)
    print("Result:", core.book("R1", 2, store))


if __name__ == "__main__":
    main()
