from entities import ReservationError, Stock
from use_cases import ReserveRequest, ReserveResult, ReserveStock


class MemoryStock:
    def __init__(self, initial: list[Stock]) -> None:
        self.items = {stock.sku: stock for stock in initial}

    def get(self, sku: str) -> Stock | None:
        return self.items.get(sku)

    def save(self, stock: Stock) -> None:
        self.items[stock.sku] = stock


def present(result: ReserveResult) -> str:
    return f"RESERVED {result.sku} remaining={result.remaining}"


def handle(sku: str, quantity_text: str, use_case: ReserveStock) -> str:
    try:
        quantity = int(quantity_text)
    except ValueError:
        return "ERROR quantity must be an integer"
    try:
        result = use_case.execute(ReserveRequest(sku, quantity))
    except ReservationError as error:
        return f"ERROR {error}"
    return present(result)
