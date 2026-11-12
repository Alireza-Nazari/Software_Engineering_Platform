"""Compare two integer totals on the same reusable input."""

from timeit import repeat


def loop_total(values: list[int]) -> int:
    total = 0
    for value in values:
        total += value
    return total


def builtin_total(values: list[int]) -> int:
    return sum(values)


def main() -> None:
    values = list(range(10_000))
    expected = 49_995_000
    assert loop_total(values) == builtin_total(values) == expected
    number = 200
    for name, function in [("loop", loop_total), ("sum", builtin_total)]:
        samples = repeat(lambda: function(values), number=number, repeat=5)
        per_call = [round(seconds / number * 1_000_000, 1) for seconds in samples]
        print(f"{name} microseconds/call: {per_call}")
    print("equal results:", expected)


if __name__ == "__main__":
    main()
