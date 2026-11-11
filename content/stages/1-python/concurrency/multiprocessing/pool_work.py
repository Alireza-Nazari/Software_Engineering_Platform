"""Return independent CPU calculations through an ordered pool map."""

import multiprocessing as mp


def square_sum(limit: int) -> int:
    return sum(number * number for number in range(limit))


def main() -> None:
    limits = [4, 6, 8]
    ctx = mp.get_context("spawn")
    with ctx.Pool(processes=2) as pool:
        results = pool.map(square_sum, limits, chunksize=1)
    print("results:", results)
    print("total:", sum(results))


if __name__ == "__main__":
    main()
