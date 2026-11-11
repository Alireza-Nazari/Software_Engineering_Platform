import pytest
from shipping import shipping_cents


def test_below_threshold() -> None:
    assert shipping_cents(4999) == 450


def test_at_threshold() -> None:
    assert shipping_cents(5000) == 0


def test_above_threshold() -> None:
    assert shipping_cents(5001) == 0


def test_negative_subtotal() -> None:
    with pytest.raises(ValueError, match="^subtotal must be nonnegative$"):
        shipping_cents(-1)
