"""Check resource cleanup and concurrency using events, not scheduling sleeps."""

from concurrent.futures import ThreadPoolExecutor
from threading import Condition, Event, Lock
from unittest.mock import patch

import dining
from reservations import PairPool


def test_dining_cleanup() -> None:
    class MealFailure(Exception):
        pass

    for strategy in ("ordered", "room"):
        locks = []
        gates = []
        original_semaphore = dining.BoundedSemaphore

        def make_lock():
            lock = Lock()
            locks.append(lock)
            return lock

        def make_gate(value):
            gate = original_semaphore(value)
            gates.append(gate)
            return gate

        def fail_during_meal(_seconds):
            raise MealFailure("simulated failure while holding both forks")

        with patch.object(dining, "Lock", make_lock), patch.object(
            dining, "BoundedSemaphore", make_gate
        ), patch.object(dining, "sleep", fail_during_meal):
            try:
                dining.dine(strategy)
            except MealFailure:
                pass
            else:
                raise AssertionError("worker exception did not reach the caller")

        assert len(locks) == 5
        assert all(not lock.locked() for lock in locks)
        gate = gates[0]
        acquired = 0
        try:
            while gate.acquire(blocking=False):
                acquired += 1
            assert acquired == 4
        finally:
            for _ in range(acquired):
                gate.release()
        print(f"PASS: {strategy} releases forks and admission permits after worker failures")


def test_pair_reservations() -> None:
    pool = PairPool()
    waiting = Event()

    class ObservedCondition(Condition):
        def wait(self, timeout=None):
            # Signal from inside the guard, immediately before the actual wait.
            waiting.set()
            return super().wait(timeout)

    pool._condition = ObservedCondition()

    def use_pair(a, b):
        with pool.hold(a, b):
            return a, b

    with ThreadPoolExecutor(max_workers=2) as executor:
        with pool.hold(10, 20):
            conflicting = executor.submit(use_pair, 20, 10)
            assert waiting.wait(5), "conflicting request never reached the wait"
            with pool._condition:
                assert pool._busy == {10, 20}
                assert not conflicting.done()
            disjoint = executor.submit(use_pair, 30, 40)
            assert disjoint.result(timeout=5) == (30, 40)
            assert not conflicting.done()
        assert conflicting.result(timeout=5) == (20, 10)
    assert pool._busy == set()
    print("PASS: conflicting pairs wait; disjoint pairs finish while another pair is held")

    try:
        with pool.hold(10, 20):
            raise ValueError("simulated movement failure")
    except ValueError:
        pass
    assert pool._busy == set()
    with pool.hold(20, 10):
        assert pool._busy == {10, 20}
    with pool.hold(10, 10):
        assert pool._busy == {10}
    assert pool._busy == set()
    print("PASS: pair cleanup, reversed IDs, and same-bin requests")


if __name__ == "__main__":
    # The parent verifier enforces a 20-second process deadline if a regression hangs.
    test_dining_cleanup()
    test_pair_reservations()
