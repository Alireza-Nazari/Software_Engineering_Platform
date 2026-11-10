"""Deterministic replication-progress examples; no database connection required."""


def describe(leader: int, received: int, applied: int) -> str:
    if not 0 <= applied <= received <= leader:
        raise ValueError("Expected ordered positions from the same log")
    transport = leader - received
    replay = received - applied
    return f"transport={transport}, replay={replay}, total={leader - applied}"


def main() -> None:
    samples = [(12, 9, 8), (12, 12, 8), (12, 12, 12)]
    for number, positions in enumerate(samples, start=1):
        print(f"sample {number}: {describe(*positions)}")

    backlog = 600
    incoming_per_second = 80
    apply_per_second = 100
    net_drain = apply_per_second - incoming_per_second
    print(f"catch-up estimate: {backlog / net_drain:.0f} seconds")


if __name__ == "__main__":
    main()
