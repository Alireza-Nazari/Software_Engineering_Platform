"""Prepare display labels with normalized_labels."""


def normalized_labels(values: list[str]) -> list[str]:
    """Return sorted, unique, nonempty labels after trimming and lowercasing.

    Leave values unchanged. Remove duplicates after normalization.

    Args:
        values: Labels that may contain surrounding whitespace.

    Returns:
        A new list sorted by Python's string ordering.

    Examples:
        >>> normalized_labels([" Blue ", "blue", "", "Red"])
        ['blue', 'red']
        >>> normalized_labels([])
        []
    """
    return sorted({value.strip().lower() for value in values if value.strip()})


if __name__ == "__main__":
    source = [" Blue ", "blue", "", "Red"]
    print(normalized_labels(source))
    print(source)
