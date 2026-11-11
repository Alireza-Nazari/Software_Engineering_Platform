def line_total(price: int, quantity: int) -> int:
    return price + quantity  # Intentional bug.

def checkout() -> int:
    unit_price = 20
    quantity = 3
    breakpoint()
    total = line_total(unit_price, quantity)
    return total

print(checkout())
