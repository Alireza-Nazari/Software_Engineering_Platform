def line_total(price: int, quantity: int) -> int:
    total = price + quantity  # Intentional bug.
    return total

for quantity in [1, 2, 3]:
    print(line_total(20, quantity))
