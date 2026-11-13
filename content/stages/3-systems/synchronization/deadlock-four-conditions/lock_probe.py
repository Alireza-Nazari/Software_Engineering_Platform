"""Inspect two opposing lock requests without performing blocking acquisitions."""

from threading import Barrier, BrokenBarrierError, Lock, Thread


def main() -> None:
    left = Lock()
    right = Lock()
    ready = Barrier(2, timeout=5)
    inspected = Barrier(2, timeout=5)
    results = ["not run", "not run"]

    def probe(slot: int, first: Lock, second: Lock) -> None:
        with first:
            try:
                ready.wait()
                acquired = second.acquire(blocking=False)
                if acquired:
                    second.release()
                results[slot] = str(acquired)
                inspected.wait()
            except BrokenBarrierError:
                results[slot] = "barrier timed out"

    workers = [
        Thread(target=probe, args=(0, left, right)),
        Thread(target=probe, args=(1, right, left)),
    ]
    for worker in workers:
        worker.start()
    for worker in workers:
        worker.join()

    if results != ["False", "False"]:
        raise RuntimeError(f"probe did not complete normally: {results}")
    print("A acquired second lock:", results[0])
    print("B acquired second lock:", results[1])
    print("Both first locks released:", not left.locked() and not right.locked())


if __name__ == "__main__":
    main()
