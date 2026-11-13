"""Model waiting for independent replies; aggregate in the caller."""

from concurrent.futures import ThreadPoolExecutor
from time import sleep


def read_sensor(sensor: int) -> tuple[int, int]:
    # This is a simulated wait, not a real network request.
    sleep(0.01)
    return sensor, sensor * 10


def main() -> None:
    with ThreadPoolExecutor(max_workers=2) as pool:
        readings = dict(pool.map(read_sensor, [1, 2, 3]))
    print("readings:", readings)
    print("total:", sum(readings.values()))


if __name__ == "__main__":
    main()
