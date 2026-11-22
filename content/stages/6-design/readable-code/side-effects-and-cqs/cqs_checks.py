"""Run with Python 3.13: python3 -B cqs_checks.py."""

import io
import sys
import unittest


def preview(items: list[str]) -> list[str]:
    """Return a fresh alphabetical preview without changing the input."""
    return sorted(items)


class QueryContractTests(unittest.TestCase):
    def test_preview_is_sorted(self) -> None:
        self.assertEqual(preview(["tea", "bread"]), ["bread", "tea"])

    def test_input_order_is_preserved(self) -> None:
        items = ["tea", "bread"]
        before = items.copy()
        preview(items)
        self.assertEqual(items, before)

    def test_repeated_previews_preserve_state(self) -> None:
        items = ["tea", "bread"]
        self.assertEqual(preview(items), preview(items))
        self.assertEqual(items, ["tea", "bread"])

    def test_result_is_fresh_even_when_input_is_empty(self) -> None:
        for items in ([], ["bread", "tea"]):
            with self.subTest(items=items):
                result = preview(items)
                self.assertIsNot(result, items)
                result.append("milk")
                self.assertNotIn("milk", items)


if __name__ == "__main__":
    output = io.StringIO()
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(QueryContractTests)
    result = unittest.TextTestRunner(stream=output).run(suite)
    if not result.wasSuccessful():
        print(output.getvalue(), file=sys.stderr, end="")
        raise SystemExit(1)
    print(f"{result.testsRun} query contract checks passed")
