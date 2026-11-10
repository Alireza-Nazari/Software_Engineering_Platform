"""Reusable report calculations with an optional command-line demonstration."""


def total(prices: list[int]) -> int:
    return sum(prices)


def main() -> None:
    print("Report total:", total([4, 7]))


if __name__ == "__main__":
    main()
