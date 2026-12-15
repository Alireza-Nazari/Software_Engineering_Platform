import sqlite3
from collections.abc import Callable
from dataclasses import dataclass, field

@dataclass(frozen=True)
class OrderPlaced:
    event_id: str
    order_id: int
    total_cents: int

@dataclass
class Order:
    order_id: int
    placed: bool = False
    events: list[OrderPlaced] = field(default_factory=list)

    def place(self, event_id: str, total_cents: int) -> None:
        if self.placed or total_cents <= 0:
            raise ValueError("order cannot be placed")
        self.placed = True
        self.events.append(OrderPlaced(event_id, self.order_id, total_cents))

    def collect_events(self) -> tuple[OrderPlaced, ...]:
        pending = tuple(self.events)
        self.events.clear()
        return pending

def checkout(
    db: sqlite3.Connection,
    order_id: int,
    deliver: Callable[[OrderPlaced], None],
    *,
    abort: bool = False,
) -> None:
    order = Order(order_id)
    order.place(f"placed-{order_id}", 2500)
    with db:
        db.execute("INSERT INTO orders VALUES (?, ?)", (order_id, 2500))
        if abort:
            raise ValueError("checkout aborted")
    for event in order.collect_events():
        deliver(event)

def main() -> None:
    delivered: list[int] = []

    def receipt(event: OrderPlaced) -> None:
        if event.order_id == 43:
            raise RuntimeError("receipt unavailable")
        delivered.append(event.order_id)

    db = sqlite3.connect(":memory:", autocommit=False)
    try:
        with db:
            db.execute("CREATE TABLE orders (id INTEGER PRIMARY KEY, cents INTEGER)")
        try:
            checkout(db, 41, receipt, abort=True)
        except ValueError:
            print("41 rolled back")
        checkout(db, 42, receipt)
        try:
            checkout(db, 43, receipt)
        except RuntimeError:
            print("43 committed; receipt failed")
        print("orders:", db.execute("SELECT id FROM orders ORDER BY id").fetchall())
        print("receipts:", delivered)
    finally:
        db.close()

if __name__ == "__main__":
    main()
