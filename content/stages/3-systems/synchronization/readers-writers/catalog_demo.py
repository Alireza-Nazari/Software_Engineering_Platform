"""Read two related fields under one read permission."""

from concurrent.futures import ThreadPoolExecutor

from rwlock import RWLock


class Catalog:
    def __init__(self) -> None:
        self._gate = RWLock()
        self._version = 1
        self._price = 10

    def snapshot(self) -> tuple[int, int]:
        with self._gate.read():
            return self._version, self._price

    def publish(self, version: int, price: int) -> None:
        with self._gate.write():
            self._version = version
            self._price = price


def main() -> None:
    catalog = Catalog()
    with ThreadPoolExecutor(max_workers=4) as pool:
        readers = [pool.submit(catalog.snapshot) for _ in range(3)]
        writer = pool.submit(catalog.publish, 2, 20)
        snapshots = [reader.result() for reader in readers]
        writer.result()
    assert all(pair in {(1, 10), (2, 20)} for pair in snapshots)
    print("coherent snapshots:", len(snapshots))
    print("final:", catalog.snapshot())


if __name__ == "__main__":
    main()
