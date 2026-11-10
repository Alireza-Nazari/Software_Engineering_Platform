from dataclasses import dataclass


@dataclass
class Quote:
    quantity: int
    unit_cents: int

    def base_cents(self) -> int:
        return self.quantity * self.unit_cents

    def delivery_cents(self) -> int:
        return 400 if self.base_cents() < 3000 else 0

    def total_cents(self) -> int:
        return self.base_cents() + self.delivery_cents()

def total(quantity: int, unit_cents: int) -> int:
    return Quote(quantity, unit_cents).total_cents()

