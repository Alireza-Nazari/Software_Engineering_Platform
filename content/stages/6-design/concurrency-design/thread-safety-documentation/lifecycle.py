"""Demonstrate the board's documented close-and-drain behavior."""

from job_board import JobBoard

board = JobBoard()
board.add("invoice")
board.close()
board.close()
try:
    board.add("receipt")
except RuntimeError as error:
    print(error)
print(board.take())
print(board.take())
