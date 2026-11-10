from types import TracebackType

class BadCleanup:
    def __enter__(self) -> None:
        print("enter")

    def __exit__(self, exc_type: type[BaseException] | None,
                 exc_value: BaseException | None,
                 traceback: TracebackType | None) -> bool:
        print("cleanup saw:", exc_type.__name__ if exc_type else "none")
        return True  # BUG: suppresses the body's error.

try:
    with BadCleanup():
        int("broken")
        print("body finished")
except ValueError:
    print("caller caught ValueError")
print("after with")
