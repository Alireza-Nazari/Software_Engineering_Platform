"""Run beside rwlock.py with CPython; no sleeps or timing-based ordering."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, Event

from rwlock import RWLock


def main() -> None:
    guard = RWLock()
    config = {"limit": 10, "version": 1}
    entered = Barrier(3, timeout=5)
    release_readers = Event()

    def reader() -> tuple[int, int]:
        with guard.read():
            snapshot = (config["limit"], config["version"])
            entered.wait()
            if not release_readers.wait(timeout=5):
                raise TimeoutError("reader release was not signaled")
            return snapshot

    def replace() -> None:
        with guard.write():
            config["limit"] = 20
            config["version"] = 2

    with ThreadPoolExecutor(max_workers=3) as pool:
        readers = [pool.submit(reader) for _ in range(2)]
        try:
            entered.wait()  # Both readers still hold their read acquisitions.
            print("two readers hold the lock")
            writer = pool.submit(replace)
        finally:
            release_readers.set()
        print("reader snapshots:", [job.result(timeout=5) for job in readers])
        writer.result(timeout=5)

    with guard.read():
        current = (config["limit"], config["version"])
    print("current snapshot:", current)


if __name__ == "__main__":
    main()
