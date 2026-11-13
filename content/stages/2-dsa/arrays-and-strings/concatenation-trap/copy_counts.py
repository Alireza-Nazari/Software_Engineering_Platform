"""Count full-copy model writes without constructing the modeled text."""


def prefix_writes(lengths: list[int]) -> int:
    prefix = 0
    writes = 0
    for length in lengths:
        prefix += length
        writes += prefix
    return writes


if __name__ == "__main__":
    print("n rebuild once")
    for n in (4, 8, 16, 32):
        print(n, prefix_writes([1] * n), n)
