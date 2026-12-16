from dataclasses import dataclass

@dataclass(frozen=True)
class DiscountPolicy:
    percent: int

    def apply(self, subtotal_cents: int) -> int:
        if not 0 <= self.percent <= 100:
            raise ValueError("percent must be between 0 and 100")
        return subtotal_cents * (100 - self.percent) // 100

@dataclass(frozen=True)
class Quoter:
    policy: DiscountPolicy

    def quote(self, unit_cents: int, quantity: int) -> int:
        if unit_cents < 0 or quantity <= 0:
            raise ValueError("invalid price or quantity")
        return self.policy.apply(unit_cents * quantity)

@dataclass
class CatalogRepository:
    prices: dict[str, int]

    def unit_price(self, product: str) -> int:
        return self.prices[product]

@dataclass
class QuoteHandler:
    catalog: CatalogRepository
    pricing: Quoter

    def handle(self, product: str, quantity: int) -> int:
        unit_cents = self.catalog.unit_price(product)
        return self.pricing.quote(unit_cents, quantity)

class BuggyQuoteHandler(QuoteHandler):
    def handle(self, product: str, quantity: int) -> int:
        # BUG: this bypasses Pricing and its discount rule.
        return self.catalog.unit_price(product) * quantity

def main() -> None:
    catalog = CatalogRepository({"book": 2000})
    pricing = Quoter(DiscountPolicy(10))
    buggy = BuggyQuoteHandler(catalog, pricing)
    fixed = QuoteHandler(catalog, pricing)
    print("Buggy:", buggy.handle("book", 2))
    print("Fixed:", fixed.handle("book", 2))
    assert fixed.handle("book", 2) == 3600

if __name__ == "__main__":
    main()
