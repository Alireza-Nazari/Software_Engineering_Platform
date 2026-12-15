def reserve(
    records: dict[str, tuple[str, str]], key: str, seat: str
) -> str:
    if key in records:
        saved_seat, booking = records[key]
        if saved_seat != seat:
            raise ValueError("request key reused for a different seat")
        return booking
    if any(saved_seat == seat for saved_seat, _ in records.values()):
        raise ValueError("seat already reserved")
    booking = f"B{len(records) + 1}"
    records[key] = (seat, booking)
    return booking

records: dict[str, tuple[str, str]] = {}
for attempt in (1, 2):
    try:
        booking = reserve(records, "request-7", "A12")
        if attempt == 1:
            raise TimeoutError("response lost after save")
        print(f"attempt {attempt}: received {booking}")
    except TimeoutError:
        print(f"attempt {attempt}: outcome unknown to caller")
print(f"stored bookings: {len(records)}")
