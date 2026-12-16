"""Small, dependency-free fixtures and pipeline builders for the lesson."""

from typing import Any, TypedDict


class Order(TypedDict):
    _id: int
    tenant: str
    customer: str
    status: str
    qty: int
    unitCents: int


ORDERS: list[Order] = [
    {"_id": 1, "tenant": "shop-a", "customer": "Ada", "status": "paid", "qty": 2, "unitCents": 500},
    {"_id": 2, "tenant": "shop-a", "customer": "Ben", "status": "paid", "qty": 1, "unitCents": 1500},
    {"_id": 3, "tenant": "shop-a", "customer": "Ada", "status": "paid", "qty": 1, "unitCents": 700},
    {"_id": 4, "tenant": "shop-a", "customer": "Cy", "status": "pending", "qty": 9, "unitCents": 900},
    {"_id": 5, "tenant": "shop-a", "customer": "Cy", "status": "paid", "qty": 3, "unitCents": 500},
    {"_id": 6, "tenant": "shop-b", "customer": "Ada", "status": "paid", "qty": 10, "unitCents": 1000},
]


def minimal_pipeline() -> list[dict[str, Any]]:
    return [
        {"$match": {"tenant": "shop-a", "status": "paid"}},
        {"$sort": {"_id": 1}},
        {"$project": {"_id": 0, "customer": 1, "qty": 1}},
    ]


def line_pipeline() -> list[dict[str, Any]]:
    return [
        {"$match": {"tenant": "shop-a", "status": "paid"}},
        {"$project": {"customer": 1, "lineCents": {"$multiply": ["$qty", "$unitCents"]}}},
        {"$sort": {"_id": 1}},
    ]


def report_pipeline(tenant: str, minimum: int = 0) -> list[dict[str, Any]]:
    if not isinstance(tenant, str) or not tenant:
        raise ValueError("tenant must be a nonempty string")
    if type(minimum) is not int or minimum < 0:
        raise ValueError("minimum must be a nonnegative integer")
    return [
        {"$match": {"tenant": tenant, "status": "paid"}},
        {"$project": {"customer": 1, "lineCents": {"$multiply": ["$qty", "$unitCents"]}}},
        {"$group": {"_id": "$customer", "revenueCents": {"$sum": "$lineCents"}, "orderCount": {"$sum": 1}}},
        {"$match": {"revenueCents": {"$gte": minimum}}},
        {"$sort": {"revenueCents": -1, "_id": 1}},
        {"$project": {"_id": 0, "customer": "$_id", "revenueCents": 1, "orderCount": 1}},
    ]


def reference_report(orders: list[Order], tenant: str, minimum: int = 0) -> list[dict[str, Any]]:
    """Ordinary Python arithmetic, NOT a MongoDB emulator; valid fixture types only."""
    totals: dict[str, int] = {}
    counts: dict[str, int] = {}
    for order in orders:
        if order["tenant"] == tenant and order["status"] == "paid":
            name = order["customer"]
            totals[name] = totals.get(name, 0) + order["qty"] * order["unitCents"]
            counts[name] = counts.get(name, 0) + 1
    names = sorted(totals, key=lambda name: (-totals[name], name))
    return [
        {"customer": name, "revenueCents": totals[name], "orderCount": counts[name]}
        for name in names if totals[name] >= minimum
    ]


if __name__ == "__main__":
    import json

    print(json.dumps(reference_report(ORDERS, "shop-a"), sort_keys=True))
