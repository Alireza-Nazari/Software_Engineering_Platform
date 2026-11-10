import unittest

def reserve(stock: dict[str, int], item: str, quantity: int) -> bool:
    if quantity <= 0:
        raise ValueError("quantity must be positive")
    if item not in stock or quantity > stock[item]:
        return False
    stock[item] -= quantity
    return True

class ReservationTests(unittest.TestCase):
    def test_success_changes_only_requested_item(self) -> None:
        stock = {"notebook": 5, "pen": 8}
        self.assertIs(reserve(stock, "notebook", 2), True)
        self.assertEqual(stock, {"notebook": 3, "pen": 8})

    def test_exact_stock_is_allowed(self) -> None:
        stock = {"notebook": 5}
        self.assertIs(reserve(stock, "notebook", 5), True)
        self.assertEqual(stock, {"notebook": 0})

    def test_shortage_preserves_stock(self) -> None:
        stock = {"notebook": 5}
        self.assertIs(reserve(stock, "notebook", 6), False)
        self.assertEqual(stock, {"notebook": 5})

    def test_missing_item_does_not_create_stock(self) -> None:
        stock = {"pen": 8}
        self.assertIs(reserve(stock, "notebook", 1), False)
        self.assertEqual(stock, {"pen": 8})

    def test_invalid_quantity_preserves_stock(self) -> None:
        for item in ("notebook", "missing"):
            for quantity in (0, -1):
                with self.subTest(item=item, quantity=quantity):
                    stock = {"notebook": 5}
                    with self.assertRaises(ValueError):
                        reserve(stock, item, quantity)
                    self.assertEqual(stock, {"notebook": 5})

    def test_second_request_observes_depletion(self) -> None:
        stock = {"notebook": 1}
        self.assertIs(reserve(stock, "notebook", 1), True)
        self.assertIs(reserve(stock, "notebook", 1), False)
        self.assertEqual(stock, {"notebook": 0})

if __name__ == "__main__":
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(ReservationTests)
    result = unittest.TestResult()
    suite.run(result)
    print("tests:", result.testsRun)
    print("failures:", len(result.failures))
    print("errors:", len(result.errors))
    if not result.wasSuccessful():
        raise SystemExit(1)
