"""Run with: python3 -B -m unittest -q test_sudoku.py"""

import unittest

from sudoku import Board, solve_sudoku


class SudokuTests(unittest.TestCase):
    def setUp(self) -> None:
        self.puzzle = [list(map(int, row)) for row in (
            "023406000", "050080020", "700020406",
            "230067090", "060890200", "891230000",
            "305070000", "000010000", "910300008",
        )]
        self.expected = [
            [(r * 3 + r // 3 + c) % 9 + 1 for c in range(9)]
            for r in range(9)
        ]

    def assert_valid(self, board: Board) -> None:
        digits = set(range(1, 10))
        for row in board:
            self.assertEqual(set(row), digits)
        for c in range(9):
            self.assertEqual({board[r][c] for r in range(9)}, digits)
        for top in (0, 3, 6):
            for left in (0, 3, 6):
                self.assertEqual(
                    {board[r][c] for r in range(top, top + 3)
                     for c in range(left, left + 3)}, digits,
                )

    def test_both_orders_solve_and_preserve_givens(self) -> None:
        for use_mrv in (False, True):
            before = [row[:] for row in self.puzzle]
            answer = solve_sudoku(self.puzzle, use_mrv=use_mrv)
            self.assertEqual(answer, self.expected)
            self.assertEqual(self.puzzle, before)
            assert answer is not None
            self.assert_valid(answer)
            for r in range(9):
                for c in range(9):
                    if before[r][c]:
                        self.assertEqual(answer[r][c], before[r][c])

    def test_solved_input_returns_independent_rows(self) -> None:
        answer = solve_sudoku(self.expected)
        self.assertEqual(answer, self.expected)
        assert answer is not None
        self.assertIsNot(answer, self.expected)
        for r in range(9):
            self.assertIsNot(answer[r], self.expected[r])

    def test_unsatisfiable_input_is_unchanged(self) -> None:
        board = [[0] * 9 for _ in range(9)]
        board[0] = [1, 2, 3, 4, 5, 6, 7, 8, 0]
        board[1][8] = 9
        for use_mrv in (False, True):
            before = [row[:] for row in board]
            self.assertIsNone(solve_sudoku(board, use_mrv=use_mrv))
            self.assertEqual(board, before)

    def test_invalid_shape_and_values(self) -> None:
        class Digit(int):
            pass

        for board in ([], [[0] * 9 for _ in range(8)], [[0] * 8 for _ in range(9)]):
            with self.assertRaises(ValueError):
                solve_sudoku(board)
        for value in (-1, 10, True, False, 1.0, 0.0, "1", None, Digit(1), Digit(0)):
            with self.subTest(value=value):
                board = [[0] * 9 for _ in range(9)]
                # Deliberately bypass annotations to test runtime validation.
                board[0][0] = value  # type: ignore[assignment]
                before = [row[:] for row in board]
                with self.assertRaises(ValueError):
                    solve_sudoku(board)
                self.assertEqual(board, before)

    def test_unsatisfiable_branch_after_several_placements(self) -> None:
        board = [row[:] for row in self.puzzle]
        board[0][6] = 8
        before = [row[:] for row in board]
        for use_mrv in (False, True):
            self.assertIsNone(solve_sudoku(board, use_mrv=use_mrv))
            self.assertEqual(board, before)

    def test_each_kind_of_duplicate_given(self) -> None:
        for other_r, other_c in ((0, 4), (4, 0), (1, 1)):
            board = [[0] * 9 for _ in range(9)]
            board[0][0] = board[other_r][other_c] = 7
            with self.assertRaises(ValueError):
                solve_sudoku(board)

    def test_full_invalid_board_is_rejected(self) -> None:
        with self.assertRaises(ValueError):
            solve_sudoku([[1] * 9 for _ in range(9)])

    def test_empty_board_can_have_a_first_solution(self) -> None:
        answer = solve_sudoku([[0] * 9 for _ in range(9)], use_mrv=True)
        assert answer is not None
        self.assert_valid(answer)


if __name__ == "__main__":
    unittest.main()
