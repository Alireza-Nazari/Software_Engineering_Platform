from collections.abc import Callable

def read_if_allowed(lookup: Callable[[], object],
                    read: Callable[[], str]) -> str:
    if lookup() is not True:
        raise PermissionError("read denied")
    return read()

def trace(decision: object) -> None:
    calls: list[str] = []

    def lookup() -> object:
        calls.append("lookup")
        return decision

    def read() -> str:
        calls.append("read")
        return "private report"

    try:
        read_if_allowed(lookup, read)
        outcome = "returned"
    except PermissionError:
        outcome = "denied"
    print(repr(decision), outcome, calls)

if __name__ == "__main__":
    for decision in (True, False, None, 1):
        trace(decision)
