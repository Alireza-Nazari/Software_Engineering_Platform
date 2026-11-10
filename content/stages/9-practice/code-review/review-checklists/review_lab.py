"""Run the review lesson's four shipping-policy checks without external packages."""

import unittest


def shipping_fee(subtotal_cents: int) -> int:
    """Charge 500 cents below 5000; inputs are nonnegative integer cents."""
    return 0 if subtotal_cents >= 5000 else 500


class ShippingTests(unittest.TestCase):
    def test_zero(self) -> None:
        self.assertEqual(shipping_fee(0), 500)

    def test_below(self) -> None:
        self.assertEqual(shipping_fee(4999), 500)

    def test_threshold(self) -> None:
        self.assertEqual(shipping_fee(5000), 0)

    def test_above(self) -> None:
        self.assertEqual(shipping_fee(5001), 0)


if __name__ == "__main__":
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(ShippingTests)
    result = unittest.TestResult()
    suite.run(result)
    print(f"tests={result.testsRun}, failures={len(result.failures)}, errors={len(result.errors)}")
    if not result.wasSuccessful() or result.testsRun != 4 or result.skipped:
        raise SystemExit(1)
