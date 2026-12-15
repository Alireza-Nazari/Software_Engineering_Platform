"""Booking policy and its storage contract; no adapter imports."""
from abc import abstractmethod
from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class Booking:
    reference: str
    seats: int

    def __post_init__(self) -> None:
        if not self.reference.strip():
            raise ValueError("reference is required")
        if not 1 <= self.seats <= 4:
            raise ValueError("seats must be between 1 and 4")


class BookingStore(Protocol):
    @abstractmethod
    def put_if_absent(self, booking: Booking) -> bool:
        """Store once per reference; return False without overwriting a duplicate."""
        raise NotImplementedError


def book(reference: str, seats: int, store: BookingStore) -> str:
    booking = Booking(reference, seats)
    return "booked" if store.put_if_absent(booking) else "duplicate"
