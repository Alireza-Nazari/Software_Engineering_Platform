from dataclasses import dataclass


def quote_before(raw: str) -> int:
    quantity_text, unit_text = raw.split(",")
    quantity = int(quantity_text)
    unit_cents = int(unit_text)
    if quantity <= 0 or unit_cents < 0:
        raise ValueError("invalid order")
    base = quantity * unit_cents
    return base + (400 if base < 3000 else 0)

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

def quote_after(raw: str) -> int:
    return price(parse_order(raw))

for raw in ["2,1200", "3,1000", "3,1200", "1,0"]:
    before, after = quote_before(raw), quote_after(raw)
    assert before == after
    print(raw, after)

for raw in ["0,1200", "2,-1"]:
    try:
        quote_after(raw)
    except ValueError as error:
        print(raw, str(error))
