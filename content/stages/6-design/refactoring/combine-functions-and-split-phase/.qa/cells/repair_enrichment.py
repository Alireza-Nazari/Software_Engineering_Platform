def enrich(order: dict[str, int]) -> dict[str, int]:
    base = order["quantity"] * order["unit_cents"]
    delivery = 400 if base < 3000 else 0
    return {
        **order,
        "base_cents": base,
        "delivery_cents": delivery,
        "total_cents": base + delivery,
    }

