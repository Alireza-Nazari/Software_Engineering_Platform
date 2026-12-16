"""Two entry points delegate to the same workshop rules."""

from workshop import Workshop


def request_place(workshop: Workshop, attendee_id: str, source: str) -> str:
    try:
        workshop.reserve(attendee_id)
    except ValueError as error:
        return f"{source}: rejected ({error})"
    return f"{source}: accepted"


def main() -> None:
    workshop = Workshop("W-7", 1)
    website = request_place(workshop, "A-1", "website")
    assert website == "website: accepted"
    print(website)
    before = workshop.attendees
    staff = request_place(workshop, "B-2", "staff import")
    assert staff == "staff import: rejected (workshop full)"
    assert workshop.attendees == before
    print(staff)
    print("rejection preserved state:", workshop.attendees == before)
    workshop.cancel("A-1")
    print(request_place(workshop, "B-2", "staff import"))
    assert workshop.attendees == frozenset({"B-2"})
    assert workshop.remaining == 0
    print("remaining:", workshop.remaining)


if __name__ == "__main__":
    main()
