"""Receive a worker's explicit result before waiting for it to exit."""

from __future__ import annotations

import multiprocessing as mp
from multiprocessing.queues import Queue


def calculate(limit: int, results: Queue[int]) -> None:
    results.put(sum(number * number for number in range(limit)))


def main() -> None:
    ctx = mp.get_context("spawn")
    results: Queue[int] = ctx.Queue()
    child = ctx.Process(target=calculate, args=(6, results))
    child.start()
    try:
        answer = results.get(timeout=10)
        child.join(timeout=10)
        if child.is_alive():
            raise TimeoutError("worker did not exit")
        if child.exitcode != 0:
            raise RuntimeError("worker failed")
        print("result:", answer)
        print("exit code:", child.exitcode)
    finally:
        if child.is_alive():
            child.terminate()  # Emergency cleanup; this queue will be discarded.
            child.join()
        child.close()
        results.close()
        results.join_thread()


if __name__ == "__main__":
    main()
