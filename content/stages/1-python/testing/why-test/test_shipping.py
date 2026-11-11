def shipping_fee(subtotal_cents: int) -> int:
    return 0 if subtotal_cents >= 5000 else 600

def test_shipping_fee_at_threshold_is_zero() -> None:
    subtotal_cents = 5000
    expected = 0

    actual = shipping_fee(subtotal_cents)

    assert actual == expected

test_shipping_fee_at_threshold_is_zero()
print("threshold check passed")
