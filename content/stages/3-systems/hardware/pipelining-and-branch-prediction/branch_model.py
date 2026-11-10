"""A one-bit predictor model, not a measurement of the host processor."""


def count_misses(outcomes: list[bool], initial: bool = False) -> int:
    prediction = initial
    misses = 0
    for actual in outcomes:
        misses += int(prediction != actual)
        prediction = actual
    return misses


def main() -> None:
    streams = {
        "grouped": [False] * 4 + [True] * 4,
        "alternating": [False, True] * 4,
    }
    for name, outcomes in streams.items():
        misses = count_misses(outcomes)
        print(
            f"{name}: branches={len(outcomes)} misses={misses} "
            f"extra_cycles={2 * misses}"
        )


if __name__ == "__main__":
    main()
