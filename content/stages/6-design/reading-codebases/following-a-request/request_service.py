from request_store import Stock


def reserve(
    sku: str, quantity: int, store: Stock, events: list[str]
) -> int:
    events.append(f"service.reserve quantity={quantity}")
    remaining = store.take(sku, quantity, events)
    events.append(f"service.return remaining={remaining}")
    return remaining
