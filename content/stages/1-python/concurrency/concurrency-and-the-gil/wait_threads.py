from concurrent.futures import ThreadPoolExecutor
from threading import Barrier


def prepare(label: str, ready: Barrier) -> str:
    ready.wait(timeout=5)
    return f"{label}: ready"


def main() -> None:
    ready = Barrier(2)
    with ThreadPoolExecutor(max_workers=2) as pool:
        first = pool.submit(prepare, "A", ready)
        second = pool.submit(prepare, "B", ready)
        print(first.result())
        print(second.result())


if __name__ == "__main__":
    main()
