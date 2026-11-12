"""An exact, in-memory model of two self-excluding facets; Python 3.13."""

from collections import Counter
from dataclasses import dataclass
from typing import Literal, TypedDict


@dataclass(frozen=True)
class Product:
    id: int
    tenant: str
    name: str
    brand: str
    color: str


PRODUCTS = [
    Product(1, "north", "Trail boots", "Cedar", "red"),
    Product(2, "north", "Trail boots", "Cedar", "blue"),
    Product(3, "north", "Trail boots", "Harbor", "red"),
    Product(4, "north", "Trail boots", "Harbor", "blue"),
    Product(5, "north", "City boots", "Cedar", "red"),
    Product(6, "south", "Trail boots", "Cedar", "red"),
]


class SearchResult(TypedDict):
    total: int
    hits: list[int]
    brands: dict[str, int]
    colors: dict[str, int]


def matches(p: Product, brands: set[str], colors: set[str]) -> bool:
    return (not brands or p.brand in brands) and (
        not colors or p.color in colors
    )


def buckets(rows: list[Product], field: Literal["brand", "color"]) -> dict[str, int]:
    counts = Counter(p.brand if field == "brand" else p.color for p in rows)
    return dict(sorted(counts.items()))


def search(
    tenant: str, query: str, brands: set[str], colors: set[str], page_size: int = 1
) -> SearchResult:
    if not 1 <= page_size <= 20:
        raise ValueError("page_size must be between 1 and 20")
    q = query.strip().casefold()
    # Tenant comes from authenticated server context in a real service.
    base = [p for p in PRODUCTS if p.tenant == tenant and q in p.name.strip().casefold()]
    hits = [p for p in base if matches(p, brands, colors)]
    brand_scope = [p for p in base if matches(p, set(), colors)]
    color_scope = [p for p in base if matches(p, brands, set())]
    return {
        "total": len(hits),
        "hits": [p.id for p in sorted(hits, key=lambda p: p.id)[:page_size]],
        "brands": buckets(brand_scope, "brand"),
        "colors": buckets(color_scope, "color"),
    }


if __name__ == "__main__":
    print(search("north", "trail", {"Cedar"}, {"red"}))
    print(search("north", "trail", {"Cedar", "Harbor"}, {"red"}))
