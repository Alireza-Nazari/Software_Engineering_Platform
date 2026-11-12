"""Iterative in-place heap sort for integers; tested with CPython 3.13.1."""


def sift_down(values: list[int], root: int, end: int) -> None:
    """Repair one root in [0, end); its child subtrees must be max-heaps."""
    while 2 * root + 1 < end:
        child = 2 * root + 1
        right = child + 1
        if right < end and values[right] > values[child]:
            child = right
        if values[root] >= values[child]:
            return
        values[root], values[child] = values[child], values[root]
        root = child


def heap_sort(values: list[int]) -> None:
    """Sort values in ascending order, mutating the list and returning None."""
    n = len(values)
    for root in range(n // 2 - 1, -1, -1):
        sift_down(values, root, n)
    for end in range(n - 1, 0, -1):
        values[0], values[end] = values[end], values[0]
        sift_down(values, 0, end)


if __name__ == "__main__":
    numbers = [4, 1, 7, 3, 2]
    alias = numbers
    heap_sort(numbers)
    print(numbers)
    print("same list:", alias is numbers)
