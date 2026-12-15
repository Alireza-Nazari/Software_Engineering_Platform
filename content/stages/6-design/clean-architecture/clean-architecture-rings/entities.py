from dataclasses import dataclass


class ReservationError(ValueError):
    """An expected refusal of a reservation or stock value."""


@dataclass(frozen=True)
class Stock:
    sku: str
    available: int

    def __post_init__(self) -> None:
        if not self.sku.strip():
            raise ReservationError("product code is required")
        if self.available < 0:
            raise ReservationError("stock cannot be negative")

    def reserve(self, quantity: int) -> "Stock":
        if quantity <= 0:
            raise ReservationError("quantity must be positive")
        if quantity > self.available:
            raise ReservationError("not enough stock")
        return Stock(self.sku, self.available - quantity)


if __name__ == "__main__":
    before = Stock("PEN", 5)
    after = before.reserve(2)
    print(before.available, after.available)
