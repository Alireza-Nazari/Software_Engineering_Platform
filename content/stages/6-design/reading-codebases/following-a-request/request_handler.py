from request_service import reserve
from request_store import Stock


def handle(
    body: dict[str, str],
    allowed: bool,
    store: Stock,
    events: list[str],
) -> tuple[int, str]:
    events.append("handler.enter")
    if not allowed:
        events.append("handler.reject permission")
        return 403, "forbidden"
    try:
        sku = body["sku"]
        quantity = int(body["quantity"])
        if quantity <= 0:
            raise ValueError("quantity must be positive")
    except (KeyError, ValueError):
        events.append("handler.reject input")
        return 400, "invalid input"

    events.append(f"handler.parsed quantity={quantity}")
    try:
        remaining = reserve(sku, quantity, store, events)
    except ValueError:
        events.append("handler.reject stock")
        return 409, "insufficient stock"
    events.append("handler.respond 200")
    return 200, f"remaining={remaining}"
