from dataclasses import dataclass

@dataclass(frozen=True)
class BookingPolicy:
    max_attendees: int

    def __post_init__(self) -> None:
        if self.max_attendees < 1:
            raise ValueError("maximum must be positive")

    def accepts(self, attendees: int) -> bool:
        return 1 <= attendees <= self.max_attendees

def record_booking(
    attendees: int, policy: BookingPolicy, saved: list[int]
) -> bool:
    if not policy.accepts(attendees):
        return False
    saved.append(attendees)
    return True

def web_submit(
    attendees: int, policy: BookingPolicy, saved: list[int]
) -> str:
    accepted = record_booking(attendees, policy, saved)
    return "accepted" if accepted else "rejected"

def import_rows(
    rows: list[int], policy: BookingPolicy, saved: list[int]
) -> int:
    accepted = 0
    for attendees in rows:
        if record_booking(attendees, policy, saved):
            accepted += 1
    return accepted

def check_entry_points() -> None:
    for maximum in (1, 8, 10):
        policy = BookingPolicy(maximum)
        cases = ((0, False), (1, True), (maximum, True), (maximum + 1, False))
        for count, allowed in cases:
            web_saved = [1]
            import_saved = [1]
            expected_saved = [1, count] if allowed else [1]
            expected_message = "accepted" if allowed else "rejected"
            assert web_submit(count, policy, web_saved) == expected_message
            assert import_rows([count], policy, import_saved) == int(allowed)
            assert web_saved == expected_saved
            assert import_saved == expected_saved

def main() -> None:
    check_entry_points()
    policy = BookingPolicy(10)
    saved: list[int] = []
    print("web:", web_submit(9, policy, saved))
    print("imported:", import_rows([0, 10, 11], policy, saved))
    print("saved:", saved)

if __name__ == "__main__":
    main()
