def line_total(price: int, quantity: int) -> int:
    return price * quantity

rows = [(1200, 1), (1200, 3), (500, 0)]
for price, quantity in rows:
    amount = line_total(price, quantity)
    print(amount)
