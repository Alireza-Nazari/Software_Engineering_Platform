from dataclasses import dataclass

@dataclass(frozen=True)
class Event:
    kind: str
    quantity: int

class VersionConflict(Exception):
    pass

def rebuild(history: tuple[Event, ...]) -> int:
    available = 0
    for event in history:
        if event.kind in ("UnitsAdded", "UnitsReturned"):
            available += event.quantity
        elif event.kind == "UnitsLent":
            available -= event.quantity
        else:
            raise ValueError(f"unknown event: {event.kind}")
    return available

def decide_lend(history: tuple[Event, ...], quantity: int) -> Event:
    if quantity <= 0:
        raise ValueError("quantity must be positive")
    if quantity > rebuild(history):
        raise ValueError("insufficient kits")
    return Event("UnitsLent", quantity)

class MemoryStore:
    def __init__(self, history: tuple[Event, ...]) -> None:
        self._events = list(history)

    def read(self) -> tuple[Event, ...]:
        return tuple(self._events)

    def append(self, event: Event, expected_revision: int) -> None:
        if len(self._events) != expected_revision:
            raise VersionConflict("stream changed; reload")
        self._events.append(event)

def main() -> None:
    store = MemoryStore((Event("UnitsAdded", 5),))
    history_a = store.read()
    history_b = store.read()
    event_a = decide_lend(history_a, 4)
    event_b = decide_lend(history_b, 4)
    store.append(event_a, expected_revision=len(history_a))
    print("after A:", rebuild(store.read()))
    try:
        store.append(event_b, expected_revision=len(history_b))
    except VersionConflict as error:
        print("B append:", error)
    try:
        decide_lend(store.read(), 4)
    except ValueError as error:
        print("B after reload:", error)
    print("committed events:", len(store.read()))

if __name__ == "__main__":
    main()
