class OrderMissing(Exception):
    pass


class OrdersUnavailable(Exception):
    pass


def driver_read(order_id: str) -> dict[str, str]:
    if order_id == "slow":
        raise TimeoutError("private database address")
    rows = {"A": {"status": "packed"}, "broken": {}}
    return rows[order_id]


def load_status(order_id: str) -> str:
    try:
        row = driver_read(order_id)
    except TimeoutError as error:
        raise OrdersUnavailable("Lookup unavailable") from error
    except KeyError as error:
        raise OrderMissing("Order not found") from error
    return row["status"]


def handle_request(
    order_id: str, request_id: str, events: list[str]
) -> tuple[int, str]:
    try:
        status = load_status(order_id)
    except OrderMissing:
        return 404, "Order not found"
    except OrdersUnavailable as error:
        cause = type(error.__cause__).__name__
        events.append(f"{request_id}: OrdersUnavailable <- {cause}")
        return 503, "Order lookup unavailable"
    except Exception as error:
        events.append(f"{request_id}: unexpected {type(error).__name__}")
        return 500, "Internal error"
    return 200, status


def main() -> None:
    events: list[str] = []
    for number, order_id in enumerate(["A", "missing", "slow", "broken"], 1):
        print(handle_request(order_id, f"req-{number}", events))
    print(events)


if __name__ == "__main__":
    main()
