from collections.abc import Callable
from dataclasses import dataclass


@dataclass(frozen=True)
class Request:
    account: str | None
    seats: int


Check = Callable[[Request], str | None]


def require_account(request: Request) -> str | None:
    if request.account is None:
        return "Sign in required"
    return None


def require_positive_seats(request: Request) -> str | None:
    if request.seats <= 0:
        return "Seats must be positive"
    return None


CHECKS: tuple[Check, Check] = (require_account, require_positive_seats)


def reserve(request: Request, reservations: list[int], trace: list[str]) -> str:
    for check in CHECKS:
        trace.append(check.__name__)
        error = check(request)
        if error is not None:
            return error
    trace.append("reserve")
    reservations.append(request.seats)
    return "Reserved"


def main() -> None:
    reservations: list[int] = []
    for request in (Request(None, 2), Request("Ada", 0), Request("Ada", 2)):
        trace: list[str] = []
        result = reserve(request, reservations, trace)
        print(result, "|", " -> ".join(trace))
    print("reservations:", reservations)


if __name__ == "__main__":
    main()
