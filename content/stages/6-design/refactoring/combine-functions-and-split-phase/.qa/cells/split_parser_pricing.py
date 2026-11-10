from dataclasses import dataclass


@dataclass(frozen=True)
class Order:
    quantity: int
    unit_cents: int

def parse_order(raw: str) -> Order:
    quantity_text, unit_text = raw.split(",")
    quantity = int(quantity_text)
    unit_cents = int(unit_text)
    if quantity <= 0 or unit_cents < 0:
        raise ValueError("invalid order")
    return Order(quantity, unit_cents)

def price(order: Order) -> int:
    base = order.quantity * order.unit_cents
    return base + (400 if base < 3000 else 0)

def quote(raw: str) -> int:
    return price(parse_order(raw))

