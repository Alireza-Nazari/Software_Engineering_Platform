def shipping_cents(subtotal: int) -> int:
    """Charge 450 cents below 5000 cents; reject negative subtotals."""
    if subtotal < 0:
        raise ValueError("subtotal must be nonnegative")
    return 0 if subtotal >= 5000 else 450
