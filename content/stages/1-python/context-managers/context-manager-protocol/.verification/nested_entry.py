from types import TracebackType

class Trace:
    def __init__(self, name: str, fail: bool = False) -> None:
        self.name = name
        self.fail = fail

    def __enter__(self) -> None:
        print("enter", self.name)
        if self.fail:
            raise RuntimeError("entry failed")

    def __exit__(self, exc_type: type[BaseException] | None,
                 exc_value: BaseException | None,
                 traceback: TracebackType | None) -> None:
        print("exit", self.name, exc_type.__name__ if exc_type else "none")

with Trace("outer"), Trace("inner"):
    print("body")

try:
    with Trace("outer"), Trace("inner", fail=True):
        print("unreachable body")
except RuntimeError:
    print("caller caught entry failure")
