from __future__ import annotations

from typing import Callable, Protocol


class ShippingStrategy(Protocol):
    """Any object with a fee_cents method can be used as a strategy."""

    def fee_cents(self, weight_g: int, subtotal_cents: int) -> int: ...


class FlatRate:
    def __init__(self, cents: int) -> None:
        self._cents = cents

    def fee_cents(self, weight_g: int, subtotal_cents: int) -> int:
        return self._cents


class PerKilogram:
    def __init__(self, cents_per_kg: int) -> None:
        self._rate = cents_per_kg

    def fee_cents(self, weight_g: int, subtotal_cents: int) -> int:
        kilograms = -(-weight_g // 1000)  # round up to whole kilograms
        return kilograms * self._rate


class FreeOver:
    """Free when the subtotal reaches a threshold; otherwise use another strategy."""

    def __init__(self, threshold_cents: int, otherwise: ShippingStrategy) -> None:
        self._threshold = threshold_cents
        self._otherwise = otherwise

    def fee_cents(self, weight_g: int, subtotal_cents: int) -> int:
        if subtotal_cents >= self._threshold:
            return 0
        return self._otherwise.fee_cents(weight_g, subtotal_cents)


class Checkout:
    """The context: it owns the order data and delegates the fee to a strategy."""

    def __init__(self, subtotal_cents: int, weight_g: int, shipping: ShippingStrategy) -> None:
        self.subtotal_cents = subtotal_cents
        self.weight_g = weight_g
        self.shipping = shipping

    def total_cents(self) -> int:
        fee = self.shipping.fee_cents(self.weight_g, self.subtotal_cents)
        return self.subtotal_cents + fee


# The same idea with plain functions: a strategy is just a callable.
FeeFunction = Callable[[int, int], int]


def flat_fee(weight_g: int, subtotal_cents: int) -> int:
    return 499


def weight_fee(weight_g: int, subtotal_cents: int) -> int:
    return -(-weight_g // 1000) * 150


FEES: dict[str, FeeFunction] = {"flat": flat_fee, "weight": weight_fee}


def total_with(name: str, weight_g: int, subtotal_cents: int) -> int:
    return subtotal_cents + FEES[name](weight_g, subtotal_cents)


if __name__ == "__main__":
    order = Checkout(4000, 2500, FlatRate(499))
    print("flat:", order.total_cents())
    order.shipping = PerKilogram(150)
    print("per kg:", order.total_cents())
    order.shipping = FreeOver(5000, PerKilogram(150))
    print("free over 5000, subtotal 4000:", order.total_cents())
    order.subtotal_cents = 5200
    print("free over 5000, subtotal 5200:", order.total_cents())
    print("function strategy:", total_with("weight", 2500, 4000))
