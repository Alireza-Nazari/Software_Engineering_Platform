"""A first-solution Sudoku solver for Python 3.13; zero means empty."""

type Board = list[list[int]]


def solve_sudoku(puzzle: Board, *, use_mrv: bool = False) -> Board | None:
    """Return a solved copy or None; reject invalid givens with ValueError."""
    if len(puzzle) != 9 or any(len(row) != 9 for row in puzzle):
        raise ValueError("expected nine rows of nine cells")
    board = [row[:] for row in puzzle]
    rows: list[set[int]] = [set() for _ in range(9)]
    columns: list[set[int]] = [set() for _ in range(9)]
    boxes: list[set[int]] = [set() for _ in range(9)]
    digits = set(range(1, 10))

    for r in range(9):
        for c in range(9):
            value = board[r][c]
            if type(value) is not int or not 0 <= value <= 9:
                raise ValueError("cells must be integers from 0 through 9")
            if value == 0:
                continue
            box = 3 * (r // 3) + c // 3
            if value in rows[r] or value in columns[c] or value in boxes[box]:
                raise ValueError("duplicate given in a row, column, or box")
            rows[r].add(value)
            columns[c].add(value)
            boxes[box].add(value)

    def choose_cell() -> tuple[int, int, list[int]] | None:
        best: tuple[int, int, list[int]] | None = None
        for r in range(9):
            for c in range(9):
                if board[r][c] != 0:
                    continue
                box = 3 * (r // 3) + c // 3
                choices = sorted(digits - rows[r] - columns[c] - boxes[box])
                if not choices or not use_mrv:
                    return r, c, choices
                if best is None or len(choices) < len(best[2]):
                    best = r, c, choices
        return best

    def search() -> bool:
        cell = choose_cell()
        if cell is None:
            return True
        r, c, choices = cell
        box = 3 * (r // 3) + c // 3
        for value in choices:
            board[r][c] = value
            rows[r].add(value)
            columns[c].add(value)
            boxes[box].add(value)
            if search():
                return True
            # Undo every part of this guess before trying its sibling.
            board[r][c] = 0
            rows[r].remove(value)
            columns[c].remove(value)
            boxes[box].remove(value)
        return False

    return board if search() else None


if __name__ == "__main__":
    puzzle = [list(map(int, row)) for row in (
        "023406000",
        "050080020",
        "700020406",
        "230067090",
        "060890200",
        "891230000",
        "305070000",
        "000010000",
        "910300008",
    )]
    before = [row[:] for row in puzzle]
    answer = solve_sudoku(puzzle)
    print("solved:", answer is not None)
    if answer is not None:
        for row in answer:
            print("".join(map(str, row)))
    print("input unchanged:", puzzle == before)
    print("MRV agrees:", solve_sudoku(puzzle, use_mrv=True) == answer)

    blocked = [[0] * 9 for _ in range(9)]
    blocked[0] = [1, 2, 3, 4, 5, 6, 7, 8, 0]
    blocked[1][8] = 9
    print("no completion:", solve_sudoku(blocked) is None)
    try:
        solve_sudoku([[1] * 9 for _ in range(9)])
    except ValueError as error:
        print("invalid puzzle:", error)
