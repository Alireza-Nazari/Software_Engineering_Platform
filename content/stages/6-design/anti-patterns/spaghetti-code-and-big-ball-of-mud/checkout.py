"""Standalone example for the spaghetti code and big ball of mud lesson."""

from collections.abc import Callable


def price(subtotal: int, premium: bool) -> int:
    if subtotal < 0:
        raise ValueError("negative subtotal")
    discount_percent = 10 if premium else 0
    return subtotal - subtotal * discount_percent // 100


def checkout(
    subtotal: int,
    premium: bool,
    save: Callable[[int], None],
    send_receipt: Callable[[int], None],
) -> str:
    total = price(subtotal, premium)
    save(total)
    try:
        send_receipt(total)
    except OSError:
        return "saved; receipt pending"
    return "complete"


def main() -> None:
    saved: list[int] = []
    events: list[str] = []

    def save(total: int) -> None:
        saved.append(total)
        events.append(f"save:{total}")

    def receipt(total: int) -> None:
        events.append(f"receipt:{total}")

    def unavailable_receipt(total: int) -> None:
        events.append(f"receipt-failed:{total}")
        raise OSError("receipt unavailable")

    print(checkout(1000, True, save, receipt))
    print(checkout(1000, False, save, unavailable_receipt))
    print(saved)
    print(events)


if __name__ == "__main__":
    main()
