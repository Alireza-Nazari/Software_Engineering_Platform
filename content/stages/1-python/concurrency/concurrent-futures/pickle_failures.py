from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
from threading import Lock

square = lambda number: number * number


def use(value: object) -> str:
    return "ok"


def main() -> None:
    def nested(number: int) -> int:
        return number * number

    with ProcessPoolExecutor(
        max_workers=1, mp_context=get_context("spawn")
    ) as pool, open(__file__, encoding="utf-8") as handle:
        jobs = [(square, 3), (nested, 3), (use, Lock()), (use, handle)]
        for job, argument in jobs:
            try:
                pool.submit(job, argument).result()
            except Exception as error:
                print(type(error).__name__, error)


if __name__ == "__main__":
    main()
