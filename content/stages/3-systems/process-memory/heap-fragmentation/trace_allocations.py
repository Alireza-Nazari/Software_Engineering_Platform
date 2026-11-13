"""Compare current and peak traced allocations on native CPython 3.13."""

import tracemalloc


def main() -> None:
    tracemalloc.start()
    baseline, _ = tracemalloc.get_traced_memory()
    buffers = [bytearray(4096) for _ in range(100)]
    during, _ = tracemalloc.get_traced_memory()
    del buffers
    after, peak = tracemalloc.get_traced_memory()
    print("current grew:", during > baseline)
    print("current fell after release:", after < during)
    print("peak remembers the burst:", peak >= during)
    tracemalloc.stop()


if __name__ == "__main__":
    main()
