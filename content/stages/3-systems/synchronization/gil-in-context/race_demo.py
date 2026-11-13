"""Force a lost update, then protect the complete increment."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, Lock


def run_case(protected: bool) -> int:
    counter = [0]
    gate = Barrier(2)
    lock = Lock()

    def increment() -> None:
        if protected:
            gate.wait(timeout=5)
            with lock:
                saved = counter[0]
                counter[0] = saved + 1
        else:
            saved = counter[0]
            # Neither worker can write until both have read zero.
            gate.wait(timeout=5)
            counter[0] = saved + 1

    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = [pool.submit(increment) for _ in range(2)]
        for future in futures:
            future.result()
    return counter[0]


if __name__ == "__main__":
    print("unprotected:", run_case(False))
    print("protected:", run_case(True))
