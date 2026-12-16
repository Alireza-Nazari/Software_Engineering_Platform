"""An in-memory workshop model for sequential, already-parsed requests."""


class Workshop:
    def __init__(self, workshop_id: str, capacity: int) -> None:
        if not workshop_id:
            raise ValueError("workshop_id required")
        if capacity <= 0:
            raise ValueError("capacity must be positive")
        self._workshop_id = workshop_id
        self._capacity = capacity
        self._attendees: set[str] = set()

    @property
    def workshop_id(self) -> str:
        return self._workshop_id

    @property
    def capacity(self) -> int:
        return self._capacity

    @property
    def attendees(self) -> frozenset[str]:
        return frozenset(self._attendees)

    @property
    def remaining(self) -> int:
        return self._capacity - len(self._attendees)

    def reserve(self, attendee_id: str) -> None:
        if not attendee_id:
            raise ValueError("attendee_id required")
        if attendee_id in self._attendees:
            raise ValueError("already reserved")
        if self.remaining == 0:
            raise ValueError("workshop full")
        self._attendees.add(attendee_id)

    def cancel(self, attendee_id: str) -> None:
        if not attendee_id:
            raise ValueError("attendee_id required")
        self._attendees.discard(attendee_id)


def main() -> None:
    workshop = Workshop("W-7", 1)
    workshop.reserve("A-1")
    print(workshop.workshop_id, workshop.remaining)
    for attendee in ("A-1", "B-2"):
        try:
            workshop.reserve(attendee)
        except ValueError as error:
            print(attendee, str(error))
    workshop.cancel("A-1")
    workshop.cancel("A-1")
    print("after cancellation:", workshop.remaining)
    workshop.reserve("B-2")
    print("attendees:", sorted(workshop.attendees))


if __name__ == "__main__":
    main()
