from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from multiprocessing import get_context
from time import perf_counter


def score(limit: int) -> int:
    return sum(number * number for number in range(limit))


def main() -> None:
    limits = [5_000_000] * 4

    start = perf_counter()
    sequential = [score(limit) for limit in limits]
    print(f"sequential: {perf_counter() - start:.2f} s")

    start = perf_counter()
    with ThreadPoolExecutor(max_workers=4) as pool:
        threaded = list(pool.map(score, limits))
    print(f"threads:    {perf_counter() - start:.2f} s")

    start = perf_counter()
    with ProcessPoolExecutor(max_workers=4, mp_context=get_context("spawn")) as pool:
        processed = list(pool.map(score, limits))
    print(f"processes:  {perf_counter() - start:.2f} s")

    print(sequential == threaded == processed)


if __name__ == "__main__":
    main()
