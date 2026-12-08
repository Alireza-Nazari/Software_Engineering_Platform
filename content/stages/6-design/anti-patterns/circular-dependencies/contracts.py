from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class Receipt:
    number: int
    cents: int


class ReceiptWriter(Protocol):
    def render(self, receipt: Receipt) -> str:
        """Return text for the receipt."""
