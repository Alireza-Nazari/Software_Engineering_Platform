"""Compare booking results and effects before and after adding guard clauses."""


def book_nested(name: str, seats: int, bookings: list[str]) -> str:
    if name.strip():
        if seats > 0:
            bookings.append(name.strip())
            return "booked"
        else:
            return "sold out"
    else:
        return "name required"


def book_guarded(name: str, seats: int, bookings: list[str]) -> str:
    if not name.strip():
        return "name required"
    if seats <= 0:
        return "sold out"
    bookings.append(name.strip())
    return "booked"


def main() -> None:
    cases = [
        ("", -1, "name required", ["Existing"]),
        ("", 0, "name required", ["Existing"]),
        ("", 1, "name required", ["Existing"]),
        (" ", -1, "name required", ["Existing"]),
        (" ", 0, "name required", ["Existing"]),
        (" ", 1, "name required", ["Existing"]),
        ("Ada", -1, "sold out", ["Existing"]),
        ("Ada", 0, "sold out", ["Existing"]),
        ("Ada", 1, "booked", ["Existing", "Ada"]),
        (" Ada ", -1, "sold out", ["Existing"]),
        (" Ada ", 0, "sold out", ["Existing"]),
        (" Ada ", 1, "booked", ["Existing", "Ada"]),
    ]
    for name, seats, expected_result, expected_bookings in cases:
        before = ["Existing"]
        after = ["Existing"]
        old_result = book_nested(name, seats, before)
        new_result = book_guarded(name, seats, after)
        assert (old_result, before) == (expected_result, expected_bookings)
        assert (new_result, after) == (expected_result, expected_bookings)
    print(f"{len(cases)} booking cases passed")


if __name__ == "__main__":
    main()
