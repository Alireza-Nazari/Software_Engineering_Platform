from request_handler import handle
from request_store import Stock


def main() -> None:
    store = Stock({"notebook": 5})
    events: list[str] = []
    response = handle(
        {"sku": "notebook", "quantity": "2"}, True, store, events
    )
    print(response)
    print("stock:", store.quantities["notebook"])
    print("\n".join(events))


if __name__ == "__main__":
    main()
