"""Run with python3 -B -m unittest -v test_toy_vm.py in this directory."""

from contextlib import redirect_stdout
from io import StringIO
import unittest

from toy_vm import run


class ToyVMTests(unittest.TestCase):
    def test_every_literal_byte_is_data(self) -> None:
        for literal in range(256):
            with self.subTest(literal=literal):
                self.assertEqual(run(bytes([1, literal, 0])), literal)

    def test_subtraction_order_and_negative_results(self) -> None:
        for left, right in [(9, 4), (4, 9), (0, 255), (255, 0), (7, 7)]:
            with self.subTest(left=left, right=right):
                self.assertEqual(run(bytes([1, left, 1, right, 2, 0])), left - right)

    def test_nested_expression_preserves_waiting_operand(self) -> None:
        self.assertEqual(run(bytes([1, 9, 1, 4, 1, 1, 2, 2, 0])), 6)
        self.assertEqual(run(bytes([1, 9, 1, 4, 2, 1, 1, 2, 0])), 4)

    def test_result_can_exceed_literal_range(self) -> None:
        # 255 - (0 - 255) produces 510 even though each literal fits in a byte.
        self.assertEqual(run(bytes([1, 255, 1, 0, 1, 255, 2, 2, 0])), 510)

    def test_rejects_truncated_operands(self) -> None:
        for code in [bytes([1]), bytes([1, 7, 1])]:
            with self.subTest(code=code):
                with self.assertRaisesRegex(ValueError, "truncated PUSH8"):
                    run(code)

    def test_rejects_subtraction_underflow(self) -> None:
        for code in [bytes([2, 0]), bytes([1, 7, 2, 0])]:
            with self.subTest(code=code):
                with self.assertRaisesRegex(ValueError, "SUB needs two values"):
                    run(code)

    def test_rejects_invalid_halt(self) -> None:
        invalid = [
            bytes([0]),
            bytes([1, 9, 1, 4, 0]),
            bytes([1, 9, 0, 0]),
            bytes([1, 9, 0, 1, 4]),
        ]
        for code in invalid:
            with self.subTest(code=code):
                with self.assertRaisesRegex(ValueError, "HALT needs one result and no trailing bytes"):
                    run(code)

    def test_rejects_unknown_opcode(self) -> None:
        for code in [bytes([99]), bytes([1, 9, 99, 0])]:
            with self.subTest(code=code):
                with self.assertRaisesRegex(ValueError, "unknown opcode 99"):
                    run(code)

    def test_requires_explicit_halt(self) -> None:
        for code in [b"", bytes([1, 9]), bytes([1, 9, 1, 4, 2])]:
            with self.subTest(code=code):
                with self.assertRaisesRegex(ValueError, "missing HALT"):
                    run(code)

    def test_runs_are_independent_even_after_an_error(self) -> None:
        code = bytes([1, 9, 1, 4, 2, 0])
        before = bytes(code)
        self.assertEqual(run(code), 5)
        with self.assertRaises(ValueError):
            run(bytes([1, 99, 1]))
        self.assertEqual(run(bytes([1, 0, 0])), 0)
        self.assertEqual(run(code), 5)
        self.assertEqual(code, before)

    def test_trace_reports_instruction_boundaries_and_post_state(self) -> None:
        output = StringIO()
        with redirect_stdout(output):
            result = run(bytes([1, 9, 1, 4, 2, 0]), trace=True)
        self.assertEqual(result, 5)
        self.assertEqual(
            output.getvalue(),
            "at=0 op=1 next=2 stack=[9]\n"
            "at=2 op=1 next=4 stack=[9, 4]\n"
            "at=4 op=2 next=5 stack=[5]\n"
            "at=5 op=0 next=6 stack=[]\n",
        )

    def test_trace_is_optional(self) -> None:
        output = StringIO()
        with redirect_stdout(output):
            self.assertEqual(run(bytes([1, 9, 0])), 9)
        self.assertEqual(output.getvalue(), "")


if __name__ == "__main__":
    unittest.main()
