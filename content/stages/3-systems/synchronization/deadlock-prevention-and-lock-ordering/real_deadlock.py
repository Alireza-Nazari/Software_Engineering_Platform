"""Reproduce source-first circular waiting with bounded acquisitions."""
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, Lock


def main() -> None:
    locks = {10: Lock(), 20: Lock()}
    first_locks_held = Barrier(2, timeout=5)
    second_attempts_finished = Barrier(2, timeout=5)

    def transfer_source_first(source: int, destination: int) -> bool:
        with locks[source]:
            first_locks_held.wait()  # Both workers hold their source lock.
            acquired = locks[destination].acquire(timeout=1)
            try:
                # Keep both first locks until both second attempts time out.
                second_attempts_finished.wait()
                return acquired
            finally:
                if acquired:
                    locks[destination].release()

    with ThreadPoolExecutor(max_workers=2) as pool:
        forward = pool.submit(transfer_source_first, 10, 20)
        backward = pool.submit(transfer_source_first, 20, 10)
        print("10 -> 20: second acquisition failed:", not forward.result())
        print("20 -> 10: second acquisition failed:", not backward.result())


if __name__ == "__main__":
    main()
