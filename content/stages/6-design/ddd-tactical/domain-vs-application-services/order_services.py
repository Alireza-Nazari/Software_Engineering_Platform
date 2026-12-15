from collections.abc import Mapping
from dataclasses import dataclass, replace
from typing import Protocol

@dataclass(eq=False)
class Order:
    order_id: str
    customer_id: str
    subtotal_cents: int
    status: str = "open"
    total_cents: int | None = None

    def __post_init__(self) -> None:
        if self.subtotal_cents < 0:
            raise ValueError("negative subtotal")
        if self.status == "open":
            if self.total_cents is not None:
                raise ValueError("open order cannot have a final total")
        elif self.status == "placed":
            if self.total_cents is None or not 0 <= self.total_cents <= self.subtotal_cents:
                raise ValueError("placed order needs a valid final total")
        else:
            raise ValueError("unknown order status")

    def place(self, discount_cents: int) -> int:
        if self.status != "open":
            raise ValueError("already placed")
        if not 0 <= discount_cents <= self.subtotal_cents:
            raise ValueError("invalid discount")
        self.total_cents = self.subtotal_cents - discount_cents
        self.status = "placed"
        return self.total_cents

def loyalty_discount(subtotal_cents: int, is_member: bool) -> int:
    if subtotal_cents < 0:
        raise ValueError("negative subtotal")
    if is_member and subtotal_cents >= 10_000:
        return subtotal_cents // 10
    return 0

class OrderRepository(Protocol):
    def get(self, order_id: str) -> Order:
        raise NotImplementedError

    def save(self, order: Order) -> None:
        raise NotImplementedError

class MemoryOrders:
    def __init__(self, order: Order, *, fail_save: bool = False) -> None:
        self._orders = {order.order_id: replace(order)}
        self.fail_save = fail_save

    def get(self, order_id: str) -> Order:
        return replace(self._orders[order_id])

    def save(self, order: Order) -> None:
        if self.fail_save:
            raise OSError("save failed")
        self._orders[order.order_id] = replace(order)

def place_order(
    order_id: str,
    actor_id: str,
    orders: OrderRepository,
    members: Mapping[str, bool],
) -> int:
    order = orders.get(order_id)
    if order.customer_id != actor_id:
        raise PermissionError("not your order")
    discount = loyalty_discount(order.subtotal_cents, members[order.customer_id])
    total = order.place(discount)
    orders.save(order)
    return total

def main() -> None:
    members = {"c1": True}
    orders = MemoryOrders(Order("o1", "c1", 10_000))
    print("total:", place_order("o1", "c1", orders, members))
    print("stored:", orders.get("o1").status)
    for actor in ("stranger", "c1"):
        try:
            place_order("o1", actor, orders, members)
        except (PermissionError, ValueError) as error:
            print(error)

    failing = MemoryOrders(Order("o2", "c1", 10_000), fail_save=True)
    try:
        place_order("o2", "c1", failing, members)
    except OSError as error:
        print(error)
    print("after failure:", failing.get("o2").status)

if __name__ == "__main__":
    main()
