"""Controlled schedules for the teaching lock; run with python3 -B test_rwlock.py."""

from concurrent.futures import ThreadPoolExecutor
from threading import Condition, Event, Lock, current_thread
import unittest

from rwlock import RWLock


def await_event(event: Event) -> None:
    if not event.wait(timeout=5):
        raise TimeoutError("scheduled event did not occur")


class ObservedCondition(Condition):
    """Signal when a named worker actually waits, not merely when it starts."""

    def __init__(self, waiting: dict[str, Event]) -> None:
        super().__init__(Lock())
        self.waiting = waiting

    def wait(self, timeout: float | None = None) -> bool:
        self.waiting[current_thread().name].set()
        return super().wait(timeout)


class RWLockTests(unittest.TestCase):
    def test_active_writer_blocks_both_modes(self) -> None:
        guard = RWLock()
        waiting = {"reader": Event(), "writer": Event()}
        entered = {"reader": Event(), "writer": Event()}
        guard._changed = ObservedCondition(waiting)

        def worker(mode: str) -> None:
            current_thread().name = mode
            acquire = guard.read if mode == "reader" else guard.write
            with acquire():
                entered[mode].set()

        with ThreadPoolExecutor(max_workers=2) as pool:
            with guard.write():
                tasks = [pool.submit(worker, mode) for mode in waiting]
                for event in waiting.values():
                    await_event(event)
                self.assertFalse(any(event.is_set() for event in entered.values()))
            for task in tasks:
                task.result(timeout=5)
            self.assertTrue(all(event.is_set() for event in entered.values()))

    def test_reader_overlap_exclusion_and_writer_preference(self) -> None:
        guard = RWLock()
        writer_waiting = Event()
        late_waiting = Event()
        guard._changed = ObservedCondition(
            {"writer": writer_waiting, "late-reader": late_waiting}
        )
        early_entered, early_release = Event(), Event()
        writer_entered, writer_release = Event(), Event()
        late_entered = Event()

        def early_reader() -> None:
            with guard.read():
                early_entered.set()
                await_event(early_release)

        def writer() -> None:
            current_thread().name = "writer"
            with guard.write():
                writer_entered.set()
                await_event(writer_release)

        def late_reader() -> None:
            current_thread().name = "late-reader"
            with guard.read():
                late_entered.set()

        with ThreadPoolExecutor(max_workers=3) as pool:
            try:
                with guard.read():
                    early = pool.submit(early_reader)
                    await_event(early_entered)
                    update = pool.submit(writer)
                    await_event(writer_waiting)
                    late = pool.submit(late_reader)
                    await_event(late_waiting)
                    with guard._changed:
                        self.assertEqual(guard._readers, 2)
                        self.assertEqual(guard._waiting_writers, 1)
                        self.assertFalse(guard._writer)
                    self.assertFalse(writer_entered.is_set())
                    self.assertFalse(late_entered.is_set())
                early_release.set()
                await_event(writer_entered)
                self.assertFalse(late_entered.is_set())
                with guard._changed:
                    self.assertEqual(guard._readers, 0)
                    self.assertTrue(guard._writer)
                writer_release.set()
                for task in (early, update, late):
                    task.result(timeout=5)
                self.assertTrue(late_entered.is_set())
            finally:
                early_release.set()
                writer_release.set()

    def test_body_exceptions_release_both_modes(self) -> None:
        guard = RWLock()
        for acquire in (guard.read, guard.write):
            with self.assertRaisesRegex(ValueError, "body failed"):
                with acquire():
                    raise ValueError("body failed")
            with guard._changed:
                self.assertEqual(guard._readers, 0)
                self.assertFalse(guard._writer)
                self.assertEqual(guard._waiting_writers, 0)
        with guard.write():
            pass
        with guard.read():
            pass

    def test_notification_does_not_grant_either_mode(self) -> None:
        for mode in ("read", "write"):
            with self.subTest(mode=mode):
                waiting, rechecked, entered = Event(), Event(), Event()

                class RecheckCondition(Condition):
                    def __init__(self) -> None:
                        super().__init__(Lock())
                        self.waits = 0

                    def wait(self, timeout: float | None = None) -> bool:
                        self.waits += 1
                        (waiting if self.waits == 1 else rechecked).set()
                        return super().wait(timeout)

                guard = RWLock()
                guard._changed = RecheckCondition()

                def worker() -> None:
                    acquire = guard.read if mode == "read" else guard.write
                    with acquire():
                        entered.set()

                with ThreadPoolExecutor(max_workers=1) as pool:
                    with guard.write():
                        task = pool.submit(worker)
                        await_event(waiting)
                        with guard._changed:
                            # Wake the worker without making either mode eligible.
                            guard._changed.notify_all()
                        await_event(rechecked)
                        self.assertFalse(entered.is_set())
                    task.result(timeout=5)
                    self.assertTrue(entered.is_set())

    def test_wait_exception_removes_queued_writer(self) -> None:
        class FailingCondition(Condition):
            def wait(self, timeout: float | None = None) -> bool:
                raise RuntimeError("wait failed")

        guard = RWLock()
        guard._changed = FailingCondition(Lock())
        with guard.read():
            with ThreadPoolExecutor(max_workers=1) as pool:
                def writer() -> None:
                    with guard.write():
                        raise AssertionError("writer entered while reader active")

                task = pool.submit(writer)
                with self.assertRaisesRegex(RuntimeError, "wait failed"):
                    task.result(timeout=5)
            with guard._changed:
                self.assertEqual(guard._waiting_writers, 0)
                self.assertEqual(guard._readers, 1)
                self.assertFalse(guard._writer)
        with guard.write():
            pass


if __name__ == "__main__":
    import faulthandler

    faulthandler.dump_traceback_later(20, exit=True)
    try:
        unittest.main()
    finally:
        faulthandler.cancel_dump_traceback_later()
