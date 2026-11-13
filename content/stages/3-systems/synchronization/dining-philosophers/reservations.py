"""Share one PairPool and reserve the whole pair in one non-nested hold call."""

from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from threading import Condition


class PairPool:
    def __init__(self) -> None:
        self._condition = Condition()
        self._busy: set[int] = set()

    @contextmanager
    def hold(self, a: int, b: int) -> Iterator[None]:
        needed = {a, b}
        with self._condition:
            self._condition.wait_for(lambda: self._busy.isdisjoint(needed))
            self._busy.update(needed)  # Check and reserve under the same lock.
        try:
            yield  # The caller uses the resources without holding the guard.
        finally:
            with self._condition:
                self._busy.difference_update(needed)
                self._condition.notify_all()


def main() -> None:
    pool = PairPool()
    stock = {10: 5, 20: 5, 30: 5}

    def move(source: int, target: int, units: int) -> None:
        with pool.hold(source, target):
            if units < 0 or stock[source] < units:
                raise ValueError("invalid movement")
            stock[source] -= units
            stock[target] += units

    with ThreadPoolExecutor(max_workers=2) as executor:
        futures = [executor.submit(move, 10, 20, 1),
                   executor.submit(move, 20, 30, 2)]
        for future in futures:
            future.result()
    print("stock:", sorted(stock.items()))

    try:
        with pool.hold(10, 20):
            raise ValueError("simulated failure before work")
    except ValueError:
        print("failure handled")
    with pool.hold(20, 10):
        print("pair available again")


if __name__ == "__main__":
    main()
