from dataclasses import dataclass


def old_base(quantity: int, unit_cents: int) -> int:
    return quantity * unit_cents

def old_delivery(quantity: int, unit_cents: int) -> int:
    return 400 if old_base(quantity, unit_cents) < 3000 else 0

def old_total(quantity: int, unit_cents: int) -> int:
    return old_base(quantity, unit_cents) + old_delivery(quantity, unit_cents)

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
    # Existing callers can keep passing two integers during migration.
    return Quote(quantity, unit_cents).total_cents()

for quantity, unit_cents in [(2, 1200), (3, 1000), (3, 1200)]:
    assert total(quantity, unit_cents) == old_total(quantity, unit_cents)

quote = Quote(2, 1200)
print(quote.base_cents(), quote.delivery_cents(), quote.total_cents())
quote.quantity = 3
print(quote.total_cents())
