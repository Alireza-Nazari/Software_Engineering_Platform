"""Run from the repository root:

python3 -B -m unittest discover -s content/stages/3-systems/synchronization/deadlock-prevention-and-lock-ordering -v
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess
import sys
from threading import Barrier
from types import TracebackType
import unittest
from unittest.mock import patch

from ordered_transfer import Ledger


class LedgerTests(unittest.TestCase):
    def assert_all_released(self, ledger: Ledger) -> None:
        for lock in ledger._locks.values():
            acquired = lock.acquire(blocking=False)
            self.assertTrue(acquired, "operation leaked a lock")
            if acquired:
                lock.release()

    def test_direction_and_self_transfer(self) -> None:
        ledger = Ledger({10: 100, 20: 50})
        ledger.transfer(20, 10, 7)
        self.assertEqual(ledger.snapshot(), {10: 107, 20: 43})
        ledger.transfer(10, 10, 5)
        ledger.transfer(10, 10, 1000)  # A self-transfer never withdraws money.
        self.assertEqual(ledger.snapshot(), {10: 107, 20: 43})
        self.assert_all_released(ledger)

    def test_acquisition_order_without_scheduler_luck(self) -> None:
        held: list[int] = []
        events: list[tuple[str, int]] = []

        class RecordingLock:
            """Check the policy without blocking even if the policy regresses."""

            def __init__(self, rank: int) -> None:
                self.rank = rank

            def __enter__(self) -> bool:
                if held and self.rank <= max(held):
                    raise AssertionError("descending or duplicate acquisition")
                held.append(self.rank)
                events.append(("acquire", self.rank))
                return True

            def __exit__(
                self,
                exc_type: type[BaseException] | None,
                exc: BaseException | None,
                traceback: TracebackType | None,
            ) -> None:
                if not held or held[-1] != self.rank:
                    raise AssertionError("cleanup did not reverse acquisition")
                held.pop()
                events.append(("release", self.rank))

        ranks = (30, 10, 20)  # Deliberately different from acquisition order.
        with patch("ordered_transfer.Lock", side_effect=[RecordingLock(rank) for rank in ranks]):
            ledger = Ledger({rank: 100 for rank in ranks})

        for source, destination in [(30, 10), (10, 30)]:
            events.clear()
            ledger.transfer(source, destination, 1)
            self.assertEqual(events, [
                ("acquire", 10), ("acquire", 30),
                ("release", 30), ("release", 10),
            ])
            self.assertEqual(held, [])

        events.clear()
        ledger.snapshot()
        self.assertEqual(events, [
            ("acquire", 10), ("acquire", 20), ("acquire", 30),
            ("release", 30), ("release", 20), ("release", 10),
        ])
        self.assertEqual(held, [])
        ledger.transfer(10, 10, 1)
        self.assertEqual(held, [])
        with self.assertRaises(ValueError):
            ledger.transfer(30, 10, 1000)
        self.assertEqual(held, [])

    def test_validation_preserves_state_and_releases_locks(self) -> None:
        ledger = Ledger({10: 100, 20: 50})
        for source, destination, amount, error in [
            (10, 20, 101, ValueError),
            (20, 10, 51, ValueError),
            (10, 20, 0, ValueError),
            (10, 10, -1, ValueError),
            (10, 99, 1, KeyError),
        ]:
            with self.assertRaises(error):
                ledger.transfer(source, destination, amount)
            self.assert_all_released(ledger)
            self.assertEqual(ledger.snapshot(), {10: 100, 20: 50})
        ledger.transfer(10, 20, 1)
        self.assertEqual(ledger.snapshot(), {10: 99, 20: 51})

    def test_snapshots_and_moves_follow_one_policy(self) -> None:
        # Future.result(timeout=...) alone cannot stop a deadlocked executor:
        # leaving its with block waits for workers. A child process can be killed.
        try:
            result = subprocess.run(
                [sys.executable, "-B", str(Path(__file__).resolve()), "--threaded-check"],
                capture_output=True, text=True, timeout=10, check=False,
            )
        except subprocess.TimeoutExpired:
            self.fail("concurrent transfers and snapshots did not finish in 10 seconds")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def check_threaded_workload(self) -> None:
        ledger = Ledger({30: 1000, 10: 1000, 20: 1000})
        start = Barrier(4)

        def move(source: int, destination: int) -> None:
            start.wait(timeout=5)
            for _ in range(200):
                ledger.transfer(source, destination, 1)

        def read() -> None:
            start.wait(timeout=5)
            for _ in range(200):
                snapshot = ledger.snapshot()
                self.assertEqual(sum(snapshot.values()), 3000)
                self.assertTrue(all(value >= 0 for value in snapshot.values()))

        with ThreadPoolExecutor(max_workers=4) as pool:
            jobs = [pool.submit(move, 30, 10), pool.submit(move, 10, 30),
                    pool.submit(move, 20, 10), pool.submit(read)]
            for job in jobs:
                job.result()
        self.assertEqual(ledger.snapshot(), {30: 1000, 10: 1200, 20: 800})
        self.assert_all_released(ledger)

    def test_registry_owns_input_and_snapshot(self) -> None:
        original = {10: 100, 20: 50}
        ledger = Ledger(original)
        original[10] = 0
        snapshot = ledger.snapshot()
        snapshot[10] = 0
        self.assertEqual(ledger.snapshot(), {10: 100, 20: 50})

    def test_empty_registry_and_negative_initial_balance(self) -> None:
        self.assertEqual(Ledger({}).snapshot(), {})
        with self.assertRaises(ValueError):
            Ledger({10: -1})


if __name__ == "__main__":
    if sys.argv[1:] == ["--threaded-check"]:
        LedgerTests().check_threaded_workload()
    else:
        unittest.main()
