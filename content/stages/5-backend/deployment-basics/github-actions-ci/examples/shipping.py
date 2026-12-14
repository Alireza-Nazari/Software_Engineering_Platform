def shipping_fee(subtotal_cents: int) -> int:
    """Return shipping in cents; orders of at least 5000 ship free."""
    if subtotal_cents < 0:
        raise ValueError("subtotal must be nonnegative")
    return 0 if subtotal_cents >= 5000 else 500
