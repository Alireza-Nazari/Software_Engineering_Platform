"""Local checkout example for Over-mocking; no real payment provider is used."""

from collections.abc import Callable
import unittest
from unittest.mock import Mock


def line_total(quantity: int, unit_cents: int) -> int:
    if quantity <= 0 or unit_cents <= 0:
        raise ValueError("quantity and price must be positive")
    return quantity * unit_cents


def checkout(quantity: int, unit_cents: int, charge: Callable[[int], str]) -> str:
    return charge(line_total(quantity, unit_cents))


class FakeGateway:
    def __init__(self) -> None:
        self.charges: list[int] = []

    def charge(self, amount_cents: int) -> str:
        if amount_cents <= 0:
            raise ValueError("charge must be positive")
        self.charges.append(amount_cents)
        return f"receipt-{len(self.charges)}"


class CheckoutTests(unittest.TestCase):
    def test_totals(self) -> None:
        for quantity, price, expected in [(3, 1200, 3600), (1, 750, 750), (2, 900, 1800)]:
            with self.subTest(quantity=quantity, price=price):
                self.assertEqual(line_total(quantity, price), expected)

    def test_invalid_orders_do_not_request_payment(self) -> None:
        for quantity, price in [(0, 1200), (-1, 1200), (3, 0), (3, -1)]:
            with self.subTest(quantity=quantity, price=price):
                charge = Mock(return_value="receipt")
                with self.assertRaises(ValueError):
                    checkout(quantity, price, charge)
                charge.assert_not_called()

    def test_checkout_returns_receipt_and_charges_amount(self) -> None:
        gateway = FakeGateway()
        self.assertEqual(checkout(3, 1200, gateway.charge), "receipt-1")
        self.assertEqual(checkout(2, 900, gateway.charge), "receipt-2")
        self.assertEqual(gateway.charges, [3600, 1800])

    def test_timeout_propagates_after_one_request(self) -> None:
        timeout = TimeoutError("provider timeout")
        charge = Mock(side_effect=timeout)
        with self.assertRaises(TimeoutError) as caught:
            checkout(3, 1200, charge)
        self.assertIs(caught.exception, timeout)
        charge.assert_called_once_with(3600)

    def test_returns_each_supplied_receipt(self) -> None:
        charge = Mock(side_effect=["provider-first", "provider-second"])
        self.assertEqual(checkout(3, 1200, charge), "provider-first")
        self.assertEqual(checkout(3, 1200, charge), "provider-second")
        self.assertEqual(charge.call_count, 2)

    def test_fake_instances_do_not_share_state(self) -> None:
        first = FakeGateway()
        second = FakeGateway()
        checkout(1, 750, first.charge)
        self.assertEqual(first.charges, [750])
        self.assertEqual(second.charges, [])


if __name__ == "__main__":
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(CheckoutTests)
    result = unittest.TestResult()
    suite.run(result)
    if not result.wasSuccessful():
        raise AssertionError(result.errors + result.failures)
    print(f"{result.testsRun} tests passed")
