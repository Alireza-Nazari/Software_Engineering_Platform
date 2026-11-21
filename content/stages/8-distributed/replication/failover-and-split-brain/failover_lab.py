from dataclasses import dataclass, field


@dataclass
class BookingResource:
    epoch: int
    owner: str
    bookings: dict[str, str] = field(default_factory=dict)

    def install(self, epoch: int, owner: str) -> None:
        if epoch <= self.epoch:
            raise ValueError("epoch must increase")
        self.epoch, self.owner = epoch, owner

    def book(self, epoch: int, owner: str, seat: str, customer: str) -> str:
        # Check authority before reading or changing the booking.
        if (epoch, owner) != (self.epoch, self.owner):
            return "fenced"
        if seat in self.bookings:
            return "occupied"
        self.bookings[seat] = customer
        return "accepted"


def main() -> None:
    resource = BookingResource(7, "A")
    resource.install(8, "B")
    print("B:", resource.book(8, "B", "seat-7", "Mina"))
    print("late A:", resource.book(7, "A", "seat-8", "Omid"))
    print("unknown epoch:", resource.book(9, "A", "seat-8", "Omid"))
    print("bookings:", resource.bookings)


if __name__ == "__main__":
    main()
