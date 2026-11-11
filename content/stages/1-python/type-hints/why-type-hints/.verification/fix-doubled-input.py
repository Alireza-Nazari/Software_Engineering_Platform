def doubled_quantity(text: str) -> int:
    quantity = int(text)
    if quantity < 0:
        raise ValueError("quantity must be nonnegative")
    return quantity * 2
