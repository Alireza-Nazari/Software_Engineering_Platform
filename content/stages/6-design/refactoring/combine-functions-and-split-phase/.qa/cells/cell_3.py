from dataclasses import dataclass


@dataclass(frozen=True)
class Order:
    quantity: int
    unit_cents: int

@dataclass(frozen=True)
class PricedOrder:
    quantity: int
    unit_cents: int
    base_cents: int
    delivery_cents: int
    total_cents: int

def enrich(order: Order) -> PricedOrder:
    base = order.quantity * order.unit_cents
    delivery = 400 if base < 3000 else 0
    return PricedOrder(
        order.quantity, order.unit_cents, base, delivery, base + delivery
    )

order = Order(2, 1200)
priced = enrich(order)
edited = Order(3, 1200)
print(priced.base_cents, priced.delivery_cents, priced.total_cents)
print(priced.total_cents, enrich(edited).total_cents)
print(order)
