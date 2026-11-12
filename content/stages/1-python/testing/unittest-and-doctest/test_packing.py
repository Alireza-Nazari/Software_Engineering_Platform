import unittest

from packing import box_count


class BoxCountTests(unittest.TestCase):
    def test_counts(self) -> None:
        for items, expected in [(0, 0), (1, 1), (4, 1), (5, 2)]:
            with self.subTest(items=items):
                self.assertEqual(box_count(items, 4), expected)

    def test_rejects_invalid_inputs(self) -> None:
        for items, capacity in [(-1, 4), (1, 0), (1, -2)]:
            with self.subTest(items=items, capacity=capacity):
                with self.assertRaises(ValueError):
                    box_count(items, capacity)


if __name__ == "__main__":
    unittest.main()
