from dataclasses import dataclass
from enum import Enum
from typing import assert_never

class Status(Enum):
    PENDING = "pending"
    SHIPPED = "shipped"

@dataclass(frozen=True)
class TrackingCode:
    value: str

    def __post_init__(self) -> None:
        if not isinstance(self.value, str):
            raise TypeError("tracking must be text")
        if not self.value.strip():
            raise ValueError("tracking must not be blank")

@dataclass(frozen=True)
class Pending:
    order_id: str

@dataclass(frozen=True)
class Shipped:
    order_id: str
    tracking: TrackingCode

    def __post_init__(self) -> None:
        if not isinstance(self.tracking, TrackingCode):
            raise TypeError("tracking must be a TrackingCode")

type Order = Pending | Shipped

def ship(order: Pending, raw_tracking: str) -> Shipped:
    if not isinstance(order, Pending):
        raise TypeError("only pending orders can ship")
    code = TrackingCode(raw_tracking)
    return Shipped(order.order_id, code)

def describe(order: Order) -> str:
    if isinstance(order, Pending):
        return f"{order.order_id}: pending"
    if isinstance(order, Shipped):
        return f"{order.order_id}: track {order.tracking.value}"
    assert_never(order)

def parse_order(raw: dict[str, object]) -> Order:
    order_id = raw.get("id")
    status_text = raw.get("status")
    if not isinstance(order_id, str) or not isinstance(status_text, str):
        raise ValueError("id and status must be text")
    status = Status(status_text)
    if status is Status.PENDING:
        if set(raw) != {"id", "status"}:
            raise ValueError("pending fields must be id and status")
        return Pending(order_id)
    if status is Status.SHIPPED:
        if set(raw) != {"id", "status", "tracking"}:
            raise ValueError("shipped fields must be id, status, and tracking")
        tracking = raw["tracking"]
        if not isinstance(tracking, str):
            raise ValueError("tracking must be text")
        return Shipped(order_id, TrackingCode(tracking))
    assert_never(status)

def main() -> None:
    pending = Pending("A7")
    try:
        ship(pending, " ")
    except ValueError as error:
        print(error)
    print(describe(pending))
    print(describe(ship(pending, "ZX9")))
    raw: dict[str, object] = {
        "id": "B8", "status": "shipped", "tracking": "LM4"
    }
    print(describe(parse_order(raw)))
    try:
        parse_order({"id": "C9", "status": "shipped"})
    except ValueError as error:
        print(error)

if __name__ == "__main__":
    main()
