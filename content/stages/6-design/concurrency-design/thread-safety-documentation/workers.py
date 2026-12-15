"""Two consumers compete for one accepted job; run with local Python 3.13."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from job_board import JobBoard


def main() -> None:
    board = JobBoard()
    board.add("invoice")
    start = Barrier(2)

    def consume() -> str:
        start.wait(timeout=5)
        job = board.take()
        return "empty" if job is None else job

    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = [pool.submit(consume) for _ in range(2)]
        results = [future.result(timeout=5) for future in futures]

    assert sorted(results) == ["empty", "invoice"]
    assert board.snapshot() == ()
    print(sorted(results))
    print(board.snapshot())


if __name__ == "__main__":
    main()
