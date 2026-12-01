"""Sequential in-memory reservations with separate study-room policy."""


class Calendar:
    """One resource's sequential, in-memory reservations in integer minutes."""

    def __init__(self) -> None:
        self._windows: list[tuple[int, int]] = []

    def reserve(self, start: int, end: int) -> bool:
        """Record [start, end); False on overlap, ValueError if start >= end.

        Refusal or invalid input leaves all reservations unchanged.
        """
        if start >= end:
            raise ValueError("start must precede end")
        if any(start < stop and begin < end for begin, stop in self._windows):
            return False
        self._windows.append((start, end))
        return True


def book_study_room(calendar: Calendar, start: int, end: int) -> bool:
    """Apply the 60-minute study limit; False can also mean an overlap."""
    if end - start > 60:
        return False
    return calendar.reserve(start, end)


if __name__ == "__main__":
    room = Calendar()
    machine = Calendar()
    print("long room request:", book_study_room(room, 0, 120))
    print("short room request:", book_study_room(room, 0, 60))
    print("room conflict:", book_study_room(room, 30, 45))
    print("machine maintenance:", machine.reserve(0, 120))
    print("room maintenance conflict:", room.reserve(45, 165))
    print("room maintenance after study:", room.reserve(60, 180))
