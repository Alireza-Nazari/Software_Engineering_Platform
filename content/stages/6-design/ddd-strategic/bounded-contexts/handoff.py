"""Sequential, in-memory handoff; runnable companion to the final lab cell."""

from dataclasses import dataclass, replace

@dataclass(frozen=True)
class SalesOrder:
    order_id: str
    quantities: tuple[int, ...]
    status: str

@dataclass(frozen=True)
class PickRequest:
    source_order_id: str
    units: int

@dataclass(frozen=True)
class Work:
    source_order_id: str
    units: int
    status: str = "queued"

def request_picking(order: SalesOrder) -> PickRequest:
    if order.status != "paid":
        raise ValueError("only paid orders can request picking")
    if not order.order_id.strip():
        raise ValueError("order identifier is required")
    if not order.quantities or any(q <= 0 for q in order.quantities):
        raise ValueError("each line needs a positive quantity")
    return PickRequest(order.order_id, sum(order.quantities))

def accept(request: PickRequest, records: dict[str, Work]) -> Work:
    if not request.source_order_id.strip() or request.units <= 0:
        raise ValueError("identifier and positive units required")
    previous = records.get(request.source_order_id)
    if previous is not None:
        if previous.units != request.units:
            raise ValueError("conflicting request for existing work")
        return previous
    work = Work(request.source_order_id, request.units)
    records[request.source_order_id] = work
    return work

def main() -> None:
    records: dict[str, Work] = {}
    request = request_picking(SalesOrder("O-17", (2, 1), "paid"))
    work = accept(request, records)
    print("First acceptance:", work.status)
    # This represents a warehouse action, not an incoming Sales update.
    records["O-17"] = replace(work, status="packed")
    print("After retry:", accept(request, records).status)
    print("Work records:", len(records))
    try:
        accept(PickRequest("O-17", 4), records)
    except ValueError as error:
        print("Rejected:", error)

if __name__ == "__main__":
    main()
