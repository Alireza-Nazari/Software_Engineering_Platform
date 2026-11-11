def shipping_cents(subtotal: int) -> int:
    return 0 if subtotal > 5000 else 450  # BUG: excludes the boundary.


def test_free_shipping_at_threshold() -> None:
    actual = shipping_cents(5000)
    expected = 0
    assert actual == expected
