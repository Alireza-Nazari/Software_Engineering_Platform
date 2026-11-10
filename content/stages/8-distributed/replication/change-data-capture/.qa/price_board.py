changes: list[tuple[int, int]] = [(7, 1200), (7, 1350)]
search: dict[int, int] = {}
for product_id, price_cents in changes:
    search[product_id] = price_cents
print(search)
