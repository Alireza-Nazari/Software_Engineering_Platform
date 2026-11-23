"""Companion checks for lesson 2.25.06; verified with CPython 3.13.1."""

import unittest


def first_max_index(values: list[int]) -> int | None:
    if not values:
        return None
    best_index = 0
    for i in range(1, len(values)):
        if values[i] > values[best_index]:
            best_index = i
    return best_index


def encode_total(values: list[int]) -> bytes:
    return sum(values).to_bytes(4, "big", signed=True)


class EdgeCaseTests(unittest.TestCase):
    def test_named_cases(self) -> None:
        cases: list[tuple[str, list[int], int | None]] = [
            ("ordinary", [3, 8, 4], 1),
            ("empty", [], None),
            ("singleton", [-7], 0),
            ("zero", [0], 0),
            ("tie", [4, 9, 9], 1),
            ("separated tie", [9, 1, 9], 0),
            ("all equal", [-3, -3, -3], 0),
            ("all negative", [-8, -3, -5], 1),
            ("winner last", [1, 2], 1),
            ("huge integers", [2**80, 2**80 + 1], 1),
        ]
        for name, values, expected in cases:
            with self.subTest(case=name):
                before = values.copy()
                self.assertEqual(first_max_index(values), expected)
                self.assertEqual(values, before)

    def test_large_shapes(self) -> None:
        n = 100_000
        for name, values, expected in [
            ("increasing", list(range(n)), n - 1),
            ("decreasing", list(range(n, 0, -1)), 0),
            ("equal", [-5] * n, 0),
        ]:
            with self.subTest(case=name):
                before = values.copy()
                self.assertEqual(first_max_index(values), expected)
                self.assertEqual(values, before)

    def test_signed_output_boundary(self) -> None:
        low = -(2**31)
        high = 2**31 - 1
        for values, expected in [
            ([], b"\x00\x00\x00\x00"),
            ([low], b"\x80\x00\x00\x00"),
            ([high], b"\x7f\xff\xff\xff"),
            ([high, 1, -1], b"\x7f\xff\xff\xff"),
        ]:
            with self.subTest(values=values):
                self.assertEqual(encode_total(values), expected)
        for values in ([low, -1], [high, 1]):
            with self.subTest(values=values):
                with self.assertRaises(OverflowError):
                    encode_total(values)


if __name__ == "__main__":
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(EdgeCaseTests)
    result = unittest.TestResult()
    suite.run(result)
    print(
        f"tests={result.testsRun} "
        f"failures={len(result.failures)} errors={len(result.errors)}"
    )
    for test, details in result.failures + result.errors:
        print(test)
        print(details)
    raise SystemExit(0 if result.wasSuccessful() else 1)
