from types import TracebackType

class IgnoreValueError:
    def __enter__(self) -> None:
        pass

    def __exit__(self, exc_type: type[BaseException] | None,
                 exc_value: BaseException | None,
                 traceback: TracebackType | None) -> bool:
        return exc_type is ValueError

with IgnoreValueError():
    int("optional value missing")
    print("not resumed")
print("used fallback")

try:
    with IgnoreValueError():
        raise TypeError("programming mistake")
except TypeError:
    print("TypeError stayed visible")
