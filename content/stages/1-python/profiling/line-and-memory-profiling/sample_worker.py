from time import perf_counter


def total_cents(rows: list[str]) -> int:
    total = 0
    for row in rows:
        cents = int(row)
        total += cents
    return total


def main() -> None:
    rows = ["120", "250", "80"] * 4_000
    deadline = perf_counter() + 10.0
    while perf_counter() < deadline:
        assert total_cents(rows) == 1_800_000
    print("workload complete")


if __name__ == "__main__":
    main()
