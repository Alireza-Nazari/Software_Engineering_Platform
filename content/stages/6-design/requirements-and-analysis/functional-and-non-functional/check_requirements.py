"""Demonstrate requirement evidence using an in-memory model and synthetic times."""


def reserve(bookings: dict[str, str], seat: str, member: str) -> str:
    if seat in bookings:
        return "unavailable"
    bookings[seat] = member
    return "confirmed"


def meets_target(samples: list[tuple[bool, int]]) -> bool:
    if not samples or any(ms < 0 for _, ms in samples):
        return False
    good = sum(correct and ms <= 200 for correct, ms in samples)
    return 100 * good >= 95 * len(samples)


def main() -> None:
    bookings: dict[str, str] = {}
    first = reserve(bookings, "A1", "alice")
    f1 = first == "confirmed" and bookings == {"A1": "alice"}
    second = reserve(bookings, "A1", "bob")
    f2 = second == "unavailable" and bookings == {"A1": "alice"}
    samples = [(True, 150)] * 18 + [(False, 10)] * 2
    checks = {
        "F1 model": f1,
        "F2 model": f2,
        "Q1 sample rule": meets_target(samples),
    }
    for requirement, passed in checks.items():
        print(f"{requirement}: {'PASS' if passed else 'FAIL'}")
    print("Evidence: synthetic fixtures; no load test performed.")


if __name__ == "__main__":
    main()
