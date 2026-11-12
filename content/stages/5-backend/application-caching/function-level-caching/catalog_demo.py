from __future__ import annotations
from threading import RLock
from cachetools import TTLCache, cached

catalog = {
    ("north", "en", "mug"): ("Blue mug", 20),
    ("north", "fr", "mug"): ("Tasse bleue", 20),
    ("south", "en", "mug"): ("Green mug", 25),
}
entries: TTLCache[tuple[str, str, str], tuple[str, int]] = TTLCache(
    maxsize=128, ttl=30
)

def catalog_key(tenant: str, language: str, product: str) -> tuple[str, str, str]:
    return tenant, language, product

@cached(cache=entries, key=catalog_key, lock=RLock())
def product_label(tenant: str, language: str, product: str) -> tuple[str, int]:
    return catalog[tenant, language, product]

print(product_label("north", "en", "mug"))
print(product_label("south", "en", "mug"))
print(product_label("north", "fr", "mug"))
print(product_label("north", "en", "mug"))
