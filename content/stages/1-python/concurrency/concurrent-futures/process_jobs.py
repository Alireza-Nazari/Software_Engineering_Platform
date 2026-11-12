from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context


def sum_squares(limit: int) -> int:
    return sum(number * number for number in range(limit))


def main() -> None:
    with ProcessPoolExecutor(
        max_workers=2, mp_context=get_context("spawn")
    ) as pool:
        print(list(pool.map(sum_squares, [5, 10, 1000])))


if __name__ == "__main__":
    main()
