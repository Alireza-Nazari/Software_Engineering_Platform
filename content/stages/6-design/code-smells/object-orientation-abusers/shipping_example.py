"""A complete shipping example for Python 3.13; run directly to check it."""

from abc import ABC, abstractmethod
from dataclasses import dataclass


class DeliveryPolicy(ABC):
    @abstractmethod
    def fee_cents(self, weight_kg: int) -> int:
        raise NotImplementedError

    @abstractmethod
    def days(self) -> int:
        raise NotImplementedError


class Standard(DeliveryPolicy):
    def fee_cents(self, weight_kg: int) -> int:
        return 500 + 200 * weight_kg

    def days(self) -> int:
        return 5


class Express(DeliveryPolicy):
    def fee_cents(self, weight_kg: int) -> int:
        return 1000 + 300 * weight_kg

    def days(self) -> int:
        return 1


def make_policy(kind: str) -> DeliveryPolicy:
    if kind == "standard":
        return Standard()
    if kind == "express":
        return Express()
    raise ValueError("unknown service")


@dataclass(frozen=True)
class Quote:
    cents: int
    days: int


class QuoteEngine:
    def quote(self, policy: DeliveryPolicy, weight_kg: int, insured: bool) -> Quote:
        if weight_kg <= 0:
            raise ValueError("weight must be positive")
        insurance_cents = 300 if insured else 0
        return Quote(policy.fee_cents(weight_kg) + insurance_cents, policy.days())


class QuoteStore:
    def __init__(self, quote: Quote) -> None:
        self._quote = quote

    def read(self) -> Quote:
        return self._quote

    def save(self, quote: Quote) -> None:
        self._quote = quote


class QuoteView:
    def __init__(self, source: QuoteStore) -> None:
        self._source = source

    def read(self) -> Quote:
        return self._source.read()


def check_contracts() -> None:
    engine = QuoteEngine()
    for kind, cents, days in (("standard", 900, 5), ("express", 1600, 1)):
        policy = make_policy(kind)
        assert engine.quote(policy, 2, False) == Quote(cents, days)
        assert engine.quote(policy, 2, True) == Quote(cents + 300, days)
        assert engine.quote(policy, 2, False) == Quote(cents, days)
        assert engine.quote(policy, 2, True) == Quote(cents + 300, days)

    for invalid_weight in (0, -1):
        try:
            engine.quote(Standard(), invalid_weight, False)
        except ValueError as error:
            assert str(error) == "weight must be positive"
        else:
            raise AssertionError("invalid weight accepted")

    try:
        make_policy("unknown")
    except ValueError as error:
        assert str(error) == "unknown service"
    else:
        raise AssertionError("unknown service accepted")

    store = QuoteStore(Quote(500, 5))
    view = QuoteView(store)
    assert view.read() == Quote(500, 5)
    assert not hasattr(view, "save")
    store.save(Quote(900, 1))
    assert view.read() == Quote(900, 1)


if __name__ == "__main__":
    check_contracts()
    engine = QuoteEngine()
    standard = engine.quote(make_policy("standard"), 2, True)
    store = QuoteStore(standard)
    view = QuoteView(store)
    print(f"standard: {view.read().cents} cents, {view.read().days} days")
    store.save(engine.quote(make_policy("express"), 2, False))
    print(f"express: {view.read().cents} cents, {view.read().days} day")
    print("shipping checks passed")
