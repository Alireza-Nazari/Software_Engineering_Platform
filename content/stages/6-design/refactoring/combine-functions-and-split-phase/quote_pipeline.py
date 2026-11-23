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

def parse_order(raw: str) -> Order:
    quantity_text, unit_text = raw.split(",")
    quantity = int(quantity_text)
    unit_cents = int(unit_text)
    if quantity <= 0 or unit_cents < 0:
        raise ValueError("invalid order")
    return Order(quantity, unit_cents)

def enrich(order: Order) -> PricedOrder:
    base = order.quantity * order.unit_cents
    delivery = 400 if base < 3000 else 0
    return PricedOrder(
        order.quantity, order.unit_cents, base, delivery, base + delivery
    )

def render_email(priced: PricedOrder) -> str:
    return f"Your quote: {priced.total_cents} cents"

def render_receipt(priced: PricedOrder) -> str:
    return (
        f"Goods {priced.base_cents} + delivery {priced.delivery_cents}"
        f" = {priced.total_cents} cents"
    )

def main() -> None:
    priced = enrich(parse_order("2,1200"))
    email = render_email(priced)
    receipt = render_receipt(priced)
    # Regression guard: both documents must show the same total.
    assert f"{priced.total_cents} cents" in email
    assert receipt.endswith(f"= {priced.total_cents} cents")
    print(email)
    print(receipt)

if __name__ == "__main__":
    main()
