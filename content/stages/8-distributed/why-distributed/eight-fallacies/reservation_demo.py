class ReservationService:
    def __init__(self) -> None:
        self.results: dict[str, tuple[str, str]] = {}

    def reserve(self, key: str, seat: str) -> str:
        if key in self.results:
            saved_seat, saved_result = self.results[key]
            if saved_seat != seat:
                raise ValueError("key reused for a different seat")
            return saved_result
        result = f"reservation-{len(self.results) + 1}"
        self.results[key] = (seat, result)
        return result

def send(service: ReservationService, key: str, seat: str,
         lose_reply: bool) -> str:
    result = service.reserve(key, seat)
    if lose_reply:
        raise TimeoutError("reply lost after storing")
    return result

def main() -> None:
    service = ReservationService()
    key = "order-42"
    for attempt in range(2):
        try:
            result = send(service, key, "A7", lose_reply=(attempt == 0))
            print("confirmed:", result)
            break
        except TimeoutError:
            print("client: unknown")
    else:
        print("still unknown; keep the key for later lookup")
    print("stored reservations:", len(service.results))
    try:
        service.reserve(key, "B8")
    except ValueError as error:
        print("rejected:", error)

if __name__ == "__main__":
    main()
