"""A framework-free order boundary; run with Python 3.13 or later."""

import json
from dataclasses import dataclass


@dataclass(frozen=True)
class CreateOrderDTO:
    sku: str
    quantity: int


def parse_request(body: str) -> CreateOrderDTO:
    value: object = json.loads(body)
    if not isinstance(value, dict):
        raise ValueError("expected an object")
    allowed = {"sku", "quantity"}
    missing = allowed - set(value)
    if missing:
        raise ValueError(f"missing field(s): {', '.join(sorted(missing))}")
    extra = set(value) - allowed
    if extra:
        raise ValueError(f"unexpected field(s): {', '.join(sorted(extra))}")
    sku = value["sku"]
    quantity = value["quantity"]
    if not isinstance(sku, str) or not sku.strip():
        raise ValueError("sku must be a nonempty string")
    if type(quantity) is not int or not 1 <= quantity <= 100:
        raise ValueError("quantity must be an integer from 1 to 100")
    return CreateOrderDTO(sku=sku, quantity=quantity)


@dataclass(frozen=True)
class Order:
    order_id: str
    customer_id: str
    sku: str
    quantity: int
    unit_cents: int
    internal_note: str

    def __post_init__(self) -> None:
        if self.quantity < 1 or self.unit_cents < 0:
            raise ValueError("invalid order amounts")

    @property
    def total_cents(self) -> int:
        return self.quantity * self.unit_cents


@dataclass(frozen=True)
class OrderResponseDTO:
    order_id: str
    total_cents: int
    currency: str


def place_order(request: CreateOrderDTO, customer_id: str) -> Order:
    # Fixed server-side catalog and stock for this single-call demonstration.
    if request.sku != "PEN":
        raise ValueError("unknown sku")
    if request.quantity > 3:
        raise ValueError("not enough stock")
    return Order("O-7", customer_id, request.sku, request.quantity, 250, "manual review")


def encode_response(order: Order) -> str:
    dto = OrderResponseDTO(order.order_id, order.total_cents, "USD")
    payload = {
        "order_id": dto.order_id,
        "total_cents": dto.total_cents,
        "currency": dto.currency,
    }
    return json.dumps(payload, sort_keys=True, allow_nan=False)


def main() -> None:
    request = parse_request('{"sku": "PEN", "quantity": 2}')
    order = place_order(request, customer_id="C-9")
    print(encode_response(order))

    for body in (
        '{"sku": "PEN", "quantity": 2, "unit_cents": 1}',
        '{"sku": "PEN"}',
        '{"sku": "PEN", "quantity": true}',
        '{"sku": "PEN", "quantity": 4}',
    ):
        try:
            dto = parse_request(body)
            place_order(dto, customer_id="C-9")
        except ValueError as error:
            print("rejected:", error)


if __name__ == "__main__":
    main()
