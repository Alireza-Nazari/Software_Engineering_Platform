from types import TracebackType

class Batch:
    def __init__(self) -> None:
        self.items: list[str] = []

    def __enter__(self) -> list[str]:
        return self.items

    def __exit__(self, exc_type: type[BaseException] | None,
                 exc_value: BaseException | None,
                 traceback: TracebackType | None) -> None:
        self.items.clear()

manager = Batch()
with manager as items:
    items.append("draft")
    print(items)
print(items)
