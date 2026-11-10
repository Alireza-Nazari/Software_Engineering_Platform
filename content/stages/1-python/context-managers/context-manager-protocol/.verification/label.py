from types import TracebackType

class Label:
    def __enter__(self) -> str:
        print("enter")
        return "report"

    def __exit__(self, exc_type: type[BaseException] | None,
                 exc_value: BaseException | None,
                 traceback: TracebackType | None) -> None:
        print("exit:", exc_type)

with Label() as name:
    print("body:", name)
print("after:", name)
