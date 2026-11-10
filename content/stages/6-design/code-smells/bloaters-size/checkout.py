from dataclasses import dataclass

@dataclass(frozen=True, kw_only=True)
class Policy:
    discount_cents: int
    free_from_cents: int
    delivery_cents: int

    def __post_init__(self) -> None:
        if min(self.discount_cents, self.free_from_cents, self.delivery_cents) < 0:
            raise ValueError("negative policy value")

class Pricer:
    def __init__(self, policy: Policy) -> None:
        self._policy = policy

    def total(self, prices: list[int]) -> int:
        if not prices or any(price < 0 for price in prices):
            raise ValueError("invalid prices")
        goods = max(0, sum(prices) - self._policy.discount_cents)
        if goods >= self._policy.free_from_cents:
            return goods
        return goods + self._policy.delivery_cents

class ReceiptBook:
    def __init__(self) -> None:
        self._receipts: list[str] = []

    def record(self, text: str) -> None:
        self._receipts.append(text)

    def history(self) -> tuple[str, ...]:
        return tuple(self._receipts)

class Checkout:
    def __init__(self, pricer: Pricer, book: ReceiptBook) -> None:
        self._pricer = pricer
        self._book = book

    def place(self, prices: list[int]) -> str:
        total = self._pricer.total(prices)
        receipt = f"Total: {total} cents"
        self._book.record(receipt)
        return receipt

def main() -> None:
    policy = Policy(discount_cents=300, free_from_cents=2000, delivery_cents=500)
    pricer = Pricer(policy)
    book = ReceiptBook()
    checkout = Checkout(pricer, book)
    for prices, expected in (([1200, 800], 2200), ([2300], 2000), ([100], 500)):
        assert pricer.total(prices) == expected
    print(checkout.place([1200, 800]))
    snapshot = book.history()
    for invalid in ([], [-1]):
        try:
            checkout.place(invalid)
        except ValueError as error:
            print(error)
        else:
            raise AssertionError("invalid purchase accepted")
        assert book.history() == snapshot
    assert snapshot == ("Total: 2200 cents",)
    print(book.history())

if __name__ == "__main__":
    main()
