from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, Lock


def count_updates(protected: bool) -> int:
    state = {"count": 0}
    ready = Barrier(2)
    lock = Lock()

    def update() -> None:
        if protected:
            ready.wait(timeout=5)
            with lock:
                seen = state["count"]
                state["count"] = seen + 1
        else:
            seen = state["count"]
            ready.wait(timeout=5)  # Force both reads before either write.
            state["count"] = seen + 1

    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = [pool.submit(update) for _ in range(2)]
        for future in futures:
            future.result()
    return state["count"]


if __name__ == "__main__":
    print("unprotected:", count_updates(False))
    print("protected:", count_updates(True))
