"""A cost model for trusted selection trees, not a GraphQL parser."""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Field:
    name: str
    count: int = 1
    weight: int = 1
    children: tuple[Field, ...] = ()


def measure(fields: tuple[Field, ...]) -> tuple[int, int]:
    depth, cost = 0, 0
    for field in fields:
        child_depth, child_cost = measure(field.children)
        depth = max(depth, 1 + child_depth)
        cost += field.weight + field.count * child_cost
    return depth, cost


def catalog(products: int, reviews: int) -> tuple[Field, ...]:
    return (Field("products", count=products, children=(
        Field("id"),
        Field("reviews", count=reviews, children=(Field("text"),)),
    )),)


cases = {
    "small": catalog(3, 2),
    "large": catalog(20, 20),
    "deep": (Field("a", children=(Field("b", children=(
        Field("c", children=(Field("id"),)),
    )),)),),
    "wide": tuple(Field(f"report{i}", weight=25) for i in range(6)),
}
for label, selection in cases.items():
    depth, cost = measure(selection)
    print(label, depth, cost, "allow" if depth <= 3 and cost <= 100 else "reject")

batch_cost = sum(measure(catalog(3, 2))[1] for _ in range(8))
print("batch", 8, batch_cost, "allow" if batch_cost <= 100 else "reject")
