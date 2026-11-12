from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context

square = lambda number: number * number


def main() -> None:
    def nested(number: int) -> int:
        return number * number

    with ProcessPoolExecutor(
        max_workers=1, mp_context=get_context("spawn")
    ) as pool:
        for job in (square, nested):
            try:
                pool.submit(job, 3).result()
            except Exception as error:
                print(type(error).__name__, error)


if __name__ == "__main__":
    main()
