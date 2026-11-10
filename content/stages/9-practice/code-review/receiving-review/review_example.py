"""Run with Python 3.13: python3 -B review_example.py."""

import io
import unittest


def expired(now: int, deadline: int | None) -> bool:
    """None means no deadline; zero remains a valid timestamp."""
    return deadline is not None and now >= deadline


class ExpirationTests(unittest.TestCase):
    def test_before_deadline(self) -> None:
        self.assertFalse(expired(99, 100))

    def test_at_deadline(self) -> None:
        self.assertTrue(expired(100, 100))
        self.assertTrue(expired(0, 0))

    def test_after_deadline(self) -> None:
        self.assertTrue(expired(101, 100))

    def test_without_deadline(self) -> None:
        self.assertFalse(expired(100, None))


def main() -> None:
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(ExpirationTests)
    diagnostics = io.StringIO()
    result = unittest.TextTestRunner(stream=diagnostics).run(suite)
    if not result.wasSuccessful():
        print(diagnostics.getvalue(), end="")
        raise SystemExit(1)
    print(f"{result.testsRun} tests passed")


if __name__ == "__main__":
    main()
