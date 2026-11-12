from __future__ import annotations
from cachetools import TTLCache, cached

class Clock:
    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now

clock = Clock()
source = {"mug": 20}
prices: TTLCache[str, int] = TTLCache(maxsize=2, ttl=5, timer=clock)

@cached(cache=prices, key=lambda product: product)
def price(product: str) -> int:
    return source[product]

print(price("mug"))
source["mug"] = 25
clock.now = 4.0
print(price("mug"))
clock.now = 5.0
print(price("mug"))
print("entries:", prices.currsize)
