from dataclasses import dataclass

@dataclass(frozen=True)
class ReserveRequest:
    product: str
    quantity: int

class Stock:
    def __init__(self, available: int) -> None:
        if available < 0:
            raise ValueError("negative stock")
        self._available = available

    @property
    def available(self) -> int:
        return self._available

    def reserve(self, quantity: int) -> None:
        if quantity <= 0:
            raise ValueError("quantity must be positive")
        if quantity > self._available:
            raise ValueError("not enough stock")
        self._available -= quantity

def handle_reservation(
    request: ReserveRequest, inventory: dict[str, Stock]
) -> int:
    stock = inventory[request.product]
    stock.reserve(request.quantity)
    return stock.available

inventory = {"lamp": Stock(5)}
for label, request in (
    ("website", ReserveRequest("lamp", 3)),
    ("importer", ReserveRequest("lamp", 4)),
):
    try:
        remaining = handle_reservation(request, inventory)
        print(label, "remaining:", remaining)
    except ValueError as error:
        print(label, "rejected:", error)
print("stored:", inventory["lamp"].available)
