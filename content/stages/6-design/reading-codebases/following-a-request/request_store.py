class Stock:
    def __init__(self, quantities: dict[str, int]) -> None:
        self.quantities = dict(quantities)

    def take(self, sku: str, quantity: int, events: list[str]) -> int:
        available = self.quantities.get(sku, 0)
        events.append(f"store.read available={available}")
        if quantity <= 0 or quantity > available:
            events.append("store.reject")
            raise ValueError("cannot reserve")
        self.quantities[sku] = available - quantity
        events.append(f"store.write remaining={self.quantities[sku]}")
        return self.quantities[sku]
