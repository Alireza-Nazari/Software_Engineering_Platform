FREE_SHIPPING_MINIMUM_CENTS = 5_000
STANDARD_SHIPPING_FEE_CENTS = 499


def shipping_fee_cents(discounted_subtotal_cents: int) -> int:
    """Return shipping cents for a subtotal after discounts, excluding tax.

    Raise ValueError for a negative subtotal. The minimum qualifies for
    free shipping. This calculation does not change an order.

    >>> shipping_fee_cents(4999)
    499
    >>> shipping_fee_cents(5000)
    0
    >>> shipping_fee_cents(5001)
    0
    >>> shipping_fee_cents(-1)
    Traceback (most recent call last):
        ...
    ValueError: subtotal must be nonnegative
    """
    if discounted_subtotal_cents < 0:
        raise ValueError("subtotal must be nonnegative")
    # The advertised offer includes orders exactly at the minimum.
    if discounted_subtotal_cents >= FREE_SHIPPING_MINIMUM_CENTS:
        return 0
    return STANDARD_SHIPPING_FEE_CENTS


if __name__ == "__main__":
    for subtotal in (4_999, 5_000, 5_001):
        print(subtotal, shipping_fee_cents(subtotal))
