import pytest


def parse_count(text: str) -> int:
    count = int(text)
    if count < 1:
        raise ValueError("count must be positive")
    return count


def test_positive_count() -> None:
    assert parse_count("3") == 3


def test_zero_count() -> None:
    with pytest.raises(ValueError, match="^count must be positive$") as excinfo:
        parse_count("0")
    assert str(excinfo.value) == "count must be positive"


def test_non_numeric_count() -> None:
    with pytest.raises(ValueError):
        parse_count("many")
