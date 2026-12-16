from request_handler import handle
from request_store import Stock


def main() -> None:
    cases = [
        ("success", "2", True),
        ("denied", "2", False),
        ("invalid", "0", True),
        ("shortage", "8", True),
    ]
    for label, quantity, allowed in cases:
        store = Stock({"notebook": 5})
        events: list[str] = []
        status, _ = handle(
            {"sku": "notebook", "quantity": quantity},
            allowed, store, events,
        )
        touched = any(event.startswith("store.") for event in events)
        print(label, status, store.quantities["notebook"], touched)


if __name__ == "__main__":
    main()
