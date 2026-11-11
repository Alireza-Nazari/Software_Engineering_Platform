from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context


def score(limit: int) -> int:
    return sum(number * number for number in range(limit))


if __name__ == "__main__":
    with ProcessPoolExecutor(max_workers=2, mp_context=get_context("spawn")) as pool:
        print(list(pool.map(score, [4, 5, 6])))
