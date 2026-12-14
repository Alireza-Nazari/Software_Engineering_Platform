import pytest

from shipping import shipping_fee


def test_below_threshold() -> None:
    assert shipping_fee(4999) == 500


def test_at_threshold() -> None:
    assert shipping_fee(5000) == 0


def test_above_threshold() -> None:
    assert shipping_fee(5001) == 0


def test_negative_subtotal() -> None:
    with pytest.raises(ValueError, match="subtotal must be nonnegative"):
        shipping_fee(-1)
