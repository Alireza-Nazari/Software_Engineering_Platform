def box_count(items: int, capacity: int) -> int:
    """Return how many boxes hold the items.

    >>> box_count(5, 4)
    2
    >>> box_count(0, 4)
    0
    """
    if items < 0 or capacity <= 0:
        raise ValueError("items must be nonnegative and capacity positive")
    return (items + capacity - 1) // capacity
