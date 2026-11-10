from types import TracebackType

class Trace:
    def __enter__(self) -> None:
        print("enter")

    def __exit__(self, exc_type: type[BaseException] | None,
                 exc_value: BaseException | None,
                 traceback: TracebackType | None) -> None:
        if exc_type is None:
            print("exit: no exception")
        else:
            print("exit:", exc_type.__name__, str(exc_value))
            print("has traceback:", traceback is not None)

def choose() -> int:
    with Trace():
        return 7

print("result:", choose())
try:
    with Trace():
        raise ValueError("bad row")
except ValueError:
    print("caller caught ValueError")
