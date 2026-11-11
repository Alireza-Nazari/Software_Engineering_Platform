from collections.abc import Callable
from functools import wraps
from typing import ParamSpec, TypeVar

P = ParamSpec("P")
R = TypeVar("R")


def traced(func: Callable[P, R]) -> Callable[P, R]:
    @wraps(func)
    def wrapper(*args: P.args, **kwargs: P.kwargs) -> R:
        print("calling", func.__name__)
        return func(*args, **kwargs)

    return wrapper


@traced
def shelf_label(number: int, *, prefix: str = "S") -> str:
    return f"{prefix}-{number}"


print(shelf_label(4, prefix="B"))
print(shelf_label.__name__)
