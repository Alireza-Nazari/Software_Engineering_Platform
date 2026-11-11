import multiprocessing as mp

square = lambda n: n * n


def main() -> None:
    ctx = mp.get_context("spawn")
    with ctx.Pool(processes=2) as pool:
        print(pool.map(square, [1, 2, 3]))


if __name__ == "__main__":
    main()
