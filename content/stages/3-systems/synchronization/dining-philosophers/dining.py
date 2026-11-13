"""Run two deadlock-prevention protocols with native Python threads."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, BoundedSemaphore, Lock
from time import sleep
from typing import Literal


def dine(strategy: Literal["ordered", "room"]) -> list[int]:
    n, rounds = 5, 3
    forks = [Lock() for _ in range(n)]
    room = BoundedSemaphore(n - 1)
    start = Barrier(n)
    meals = [0] * n

    def eat(philosopher: int) -> None:
        sleep(0.001)  # Simulate work while holding both forks.
        meals[philosopher] += 1

    def philosopher_task(philosopher: int) -> None:
        left, right = philosopher, (philosopher + 1) % n
        start.wait(timeout=10)  # All arrive BEFORE acquiring any resource.
        for _ in range(rounds):
            if strategy == "ordered":
                first, second = min(left, right), max(left, right)
                with forks[first]:
                    with forks[second]:
                        eat(philosopher)
            else:
                with room:  # Admission must happen before either fork.
                    with forks[left]:
                        with forks[right]:
                            eat(philosopher)

    with ThreadPoolExecutor(max_workers=n) as executor:
        futures = [executor.submit(philosopher_task, p) for p in range(n)]
        for future in futures:
            future.result()  # Propagate worker failures to the caller.
    return meals


if __name__ == "__main__":
    print("ordered:", dine("ordered"))
    print("room:", dine("room"))
