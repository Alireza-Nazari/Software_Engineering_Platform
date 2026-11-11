from line_profiler import profile


@profile
def total_cents(rows: list[str]) -> int:
    total = 0
    for row in rows:
        cents = int(row)
        total += cents
    return total


if __name__ == "__main__":
    rows = ["120", "250", "80"] * 4_000
    print(total_cents(rows))
