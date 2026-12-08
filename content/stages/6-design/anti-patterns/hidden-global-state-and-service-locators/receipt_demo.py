"""Run two independently configured receipt services without a global registry."""

from collections.abc import Callable
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    prefix: str


class ReceiptService:
    def __init__(self, settings: Settings, sender: Callable[[str], None]) -> None:
        self._settings = settings
        self._sender = sender

    def send(self, order_id: int, *, customer_id: str) -> None:
        self._sender(f"{self._settings.prefix}:{customer_id}:{order_id}")


def build_receipts(prefix: str, sender: Callable[[str], None]) -> ReceiptService:
    if not prefix:
        raise ValueError("prefix must not be empty")
    return ReceiptService(Settings(prefix), sender)


def main() -> None:
    north_messages: list[str] = []
    south_messages: list[str] = []
    north = build_receipts("north", north_messages.append)
    south = build_receipts("south", south_messages.append)
    north.send(7, customer_id="buyer-1")
    south.send(8, customer_id="buyer-2")
    north.send(9, customer_id="buyer-3")
    assert north_messages == ["north:buyer-1:7", "north:buyer-3:9"]
    assert south_messages == ["south:buyer-2:8"]
    print("north:", north_messages)
    print("south:", south_messages)


if __name__ == "__main__":
    main()
