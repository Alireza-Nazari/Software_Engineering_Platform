"""Deterministic read-cache model; counts modeled misses, not hardware events."""
from collections.abc import Iterable


def simulate(
    addresses: Iterable[int], line_bytes: int, sets: int, ways: int
) -> tuple[int, int]:
    if min(line_bytes, sets, ways) <= 0:
        raise ValueError("cache dimensions must be positive")
    resident: list[list[int]] = [[] for _ in range(sets)]
    hits = misses = 0
    for address in addresses:
        if address < 0:
            raise ValueError("addresses must be nonnegative")
        block = address // line_bytes
        bucket = resident[block % sets]
        if block in bucket:
            hits += 1
            bucket.remove(block)
        else:
            misses += 1
            if len(bucket) == ways:
                bucket.pop(0)
        bucket.append(block)  # Oldest on the left, most recently used on the right.
    return hits, misses


def main() -> None:
    rows, cols, element_bytes = 4, 8, 8
    line_bytes, sets, ways = 64, 1, 2  # try ways = 4
    row_order = [r * cols + c for r in range(rows) for c in range(cols)]
    col_order = [r * cols + c for c in range(cols) for r in range(rows)]
    tiled_order = [
        r * cols + c
        for r0 in range(0, rows, 2)
        for c0 in range(0, cols, 4)
        for c in range(c0, min(c0 + 4, cols))
        for r in range(r0, min(r0 + 2, rows))
    ]
    for label, order in [("row", row_order), ("column", col_order), ("tiled", tiled_order)]:
        hits, misses = simulate((i * element_bytes for i in order), line_bytes, sets, ways)
        print(f"{label}: sum={sum(order)}, hits={hits}, misses={misses}")


if __name__ == "__main__":
    main()
