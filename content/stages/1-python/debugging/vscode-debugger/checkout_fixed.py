def line_total(price: int, quantity: int) -> int:
    total = price * quantity
    return total

def checkout() -> int:
    return line_total(1200, 3)

assert line_total(1200, 3) == 3600
assert line_total(1200, 0) == 0
print(checkout())
