"""Run the lesson's booking-rule checks with Python 3.13 or later."""

import unittest


def can_reserve(requested: int, available: int) -> bool:
    """Check eligibility; this function does not allocate seats."""
    return 0 < requested <= available


class BookingRuleTests(unittest.TestCase):
    def test_ordinary_request(self) -> None:
        self.assertTrue(can_reserve(2, 3))

    def test_exact_fit_is_allowed(self) -> None:
        self.assertTrue(can_reserve(3, 3))

    def test_request_must_be_positive(self) -> None:
        self.assertFalse(can_reserve(0, 3))
        self.assertFalse(can_reserve(-1, 3))

    def test_insufficient_seats(self) -> None:
        self.assertFalse(can_reserve(4, 3))
        self.assertFalse(can_reserve(1, 0))


if __name__ == "__main__":
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(BookingRuleTests)
    result = unittest.TestResult()
    suite.run(result)
    print("tests:", result.testsRun)
    print("failures:", len(result.failures))
    print("errors:", len(result.errors))
    if not result.wasSuccessful():
        raise SystemExit(1)
