def line_total(price: int, quantity: int) -> int:
    total = price + quantity  # BUG: adding a count to a price
    return total

def checkout() -> int:
    price = 1200
    quantity = 3
    total = line_total(price, quantity)
    return total

print(checkout())
