import multiprocessing as mp


def square_sum(limit: int) -> int:
    if limit < 0:
        raise ValueError("limit must be nonnegative")
    return sum(number * number for number in range(limit))


def main() -> None:
    ctx = mp.get_context("spawn")
    with ctx.Pool(processes=2) as pool:
        pool.apply_async(square_sum, (-1,))
    print("report finished")


if __name__ == "__main__":
    main()
