from dataclasses import dataclass

@dataclass(frozen=True)
class Change:
    key: int
    version: int
    price: int | None  # None means delete in this teaching model.

prices: dict[int, int] = {}
versions: dict[int, int] = {}
events = [
    Change(7, 1, 1200),
    Change(7, 2, 1350),
    Change(7, 2, 1350),
    Change(7, 3, None),
    Change(7, 2, 1350),
    Change(7, 4, 1400),
]
for event in events:
    if event.version <= versions.get(event.key, 0):
        print("skip", event.version)
        continue
    if event.price is None:
        prices.pop(event.key, None)
    else:
        prices[event.key] = event.price
    versions[event.key] = event.version
    print("apply", event.version, sorted(prices.items()))
