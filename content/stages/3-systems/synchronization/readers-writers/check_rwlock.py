"""Deterministic native-thread checks; run with python3 -B check_rwlock.py."""

from collections.abc import Callable
from queue import Queue
from threading import Barrier, Condition, Event, Lock, Thread, current_thread

from rwlock import RWLock

LIMIT = 5.0


class ProbeCondition(Condition):
    """Expose entry into wait(), without polling or changing the lock policy."""

    def __init__(self, waiting: dict[str, Event]) -> None:
        super().__init__(Lock())
        self.waiting = waiting

    def wait(self, timeout: float | None = None) -> bool:
        event = self.waiting.get(current_thread().name)
        if event is not None:
            event.set()
        return super().wait(timeout)


def await_event(event: Event) -> None:
    assert event.wait(LIMIT), "worker did not reach the expected step"


def launch(name: str, action: Callable[[], None], errors: Queue[BaseException]) -> Thread:
    def run() -> None:
        try:
            action()
        except BaseException as error:
            errors.put(error)

    thread = Thread(name=name, target=run, daemon=True)
    thread.start()
    return thread


def finish(threads: list[Thread], errors: Queue[BaseException]) -> None:
    for thread in threads:
        thread.join(LIMIT)
        assert not thread.is_alive(), "worker failed to finish"
    if not errors.empty():
        raise errors.get_nowait()


def check_shared_readers() -> None:
    gate = RWLock()
    rendezvous = Barrier(2, timeout=LIMIT)
    errors: Queue[BaseException] = Queue()

    def reader() -> None:
        with gate.read():
            rendezvous.wait()

    threads = [launch(str(i), reader, errors) for i in range(2)]
    finish(threads, errors)


def check_writer_before_late_reader() -> None:
    gate = RWLock()
    writer_waiting, reader_waiting = Event(), Event()
    gate._condition = ProbeCondition({"writer": writer_waiting, "reader": reader_waiting})
    order: Queue[str] = Queue()
    errors: Queue[BaseException] = Queue()

    def writer() -> None:
        with gate.write():
            order.put("writer")

    def reader() -> None:
        with gate.read():
            order.put("reader")

    with gate.read():
        first = launch("writer", writer, errors)
        await_event(writer_waiting)
        second = launch("reader", reader, errors)
        await_event(reader_waiting)
        assert order.empty(), "a caller entered before the active reader left"
    finish([first, second], errors)
    assert [order.get_nowait(), order.get_nowait()] == ["writer", "reader"]


def check_active_writer_excludes_others() -> None:
    gate = RWLock()
    reader_waiting, writer_waiting = Event(), Event()
    gate._condition = ProbeCondition({"reader": reader_waiting, "writer": writer_waiting})
    entered: Queue[str] = Queue()
    errors: Queue[BaseException] = Queue()

    def reader() -> None:
        with gate.read():
            entered.put("reader")

    def writer() -> None:
        with gate.write():
            entered.put("writer")

    with gate.write():
        first = launch("reader", reader, errors)
        second = launch("writer", writer, errors)
        await_event(reader_waiting)
        await_event(writer_waiting)
        assert entered.empty()
    finish([first, second], errors)
    assert [entered.get_nowait(), entered.get_nowait()] == ["writer", "reader"]


def check_body_exceptions_release() -> None:
    gate = RWLock()
    for context in (gate.read, gate.write):
        failure = ValueError("simulated application failure")
        try:
            with context():
                raise failure
        except ValueError as caught:
            assert caught is failure
        else:
            raise AssertionError("the body exception was suppressed")
        with gate._condition:
            assert gate._readers == 0
            assert not gate._writer
            assert gate._waiting_writers == 0


def check_interrupted_writer_wait() -> None:
    class InterruptedCondition(Condition):
        def wait(self, timeout: float | None = None) -> bool:
            raise InterruptedError("simulated wait failure")

    gate = RWLock()
    gate._condition = InterruptedCondition(Lock())
    with gate.read():
        # Fault injection only: normal callers must never attempt an upgrade.
        try:
            with gate.write():
                raise AssertionError("writer should not enter")
        except InterruptedError:
            pass
        with gate._condition:
            assert gate._waiting_writers == 0
            assert not gate._writer
    with gate.read():
        pass


def check_wakeup_rechecks_predicate(role: str) -> None:
    """Notify a real waiter while another writer still holds permission."""
    gate = RWLock()
    waiting, entered = Event(), Event()
    gate._condition = ProbeCondition({role: waiting})
    errors: Queue[BaseException] = Queue()

    def worker() -> None:
        context = gate.read if role == "reader" else gate.write
        with context():
            entered.set()

    with gate.write():
        thread = launch(role, worker, errors)
        await_event(waiting)
        with gate._condition:
            # Taking the mutex ensures the worker has actually begun waiting.
            waiting.clear()
            gate._condition.notify_all()
        await_event(waiting)  # The false predicate must send it back to wait().
        with gate._condition:
            assert gate._writer
            assert gate._readers == 0
            assert not entered.is_set()
    finish([thread], errors)
    assert entered.is_set()


def check_reader_rechecks_after_notification() -> None:
    check_wakeup_rechecks_predicate("reader")


def check_writer_rechecks_after_notification() -> None:
    check_wakeup_rechecks_predicate("writer")


if __name__ == "__main__":
    checks = [
        check_shared_readers,
        check_writer_before_late_reader,
        check_active_writer_excludes_others,
        check_body_exceptions_release,
        check_interrupted_writer_wait,
        check_reader_rechecks_after_notification,
        check_writer_rechecks_after_notification,
    ]
    for check in checks:
        check()
    print(f"{len(checks)} checks passed")
