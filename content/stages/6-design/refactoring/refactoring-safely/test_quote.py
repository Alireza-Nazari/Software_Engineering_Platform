import unittest


def _shipping_cost(subtotal: int) -> int:
    return 0 if subtotal >= 5000 else 500


def quote(prices: list[int], events: list[str]) -> int:
    subtotal = 0
    for price in prices:
        if price < 0:
            raise ValueError("negative price")
        subtotal += price
    total = subtotal + _shipping_cost(subtotal)
    events.append(f"quoted:{total}")
    return total


class QuoteTests(unittest.TestCase):
    def test_boundaries(self) -> None:
        for subtotal, total in ((4999, 5499), (5000, 5000), (5001, 5001)):
            with self.subTest(subtotal=subtotal):
                self.assertEqual(quote([subtotal], []), total)

    def test_empty_basket(self) -> None:
        self.assertEqual(quote([], []), 500)

    def test_preserves_input_and_keyword_calls(self) -> None:
        prices = [3000, 2000]
        self.assertEqual(quote(prices=prices, events=[]), 5000)
        self.assertEqual(prices, [3000, 2000])

    def test_success_appends_one_event(self) -> None:
        events = ["opened"]
        total = quote([1000], events)
        self.assertIs(type(total), int)
        self.assertEqual(total, 1500)
        self.assertEqual(events, ["opened", "quoted:1500"])

    def test_rejection_has_no_new_effect(self) -> None:
        prices = [1000, -1]
        events = ["opened"]
        with self.assertRaisesRegex(ValueError, "^negative price$"):
            quote(prices, events)
        self.assertEqual(events, ["opened"])
        self.assertEqual(prices, [1000, -1])


if __name__ == "__main__":
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(QuoteTests)
    result = unittest.TestResult()
    suite.run(result)
    print(f"Tests: {result.testsRun}; failures: {len(result.failures)}; errors: {len(result.errors)}")
    if not result.wasSuccessful():
        raise SystemExit(1)
