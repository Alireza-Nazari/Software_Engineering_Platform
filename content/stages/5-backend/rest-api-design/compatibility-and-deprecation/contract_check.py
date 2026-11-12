"""Run an old consumer against three candidate order representations."""

from collections.abc import Callable

type Body = dict[str, object]
type Handler = Callable[[str], Body]


def old_client(body: Body) -> int:
    order_id = body["id"]
    total = body["total_cents"]
    if not isinstance(order_id, str):
        raise ValueError("id must be text")
    if type(total) is not int:
        raise ValueError("total_cents must be an integer")
    return total


def renamed(order_id: str) -> Body:
    return {"id": order_id, "amount_cents": 1250}


def wrong_units(order_id: str) -> Body:
    return {"id": order_id, "total_cents": 12}


def compatible(order_id: str) -> Body:
    return {"id": order_id, "total_cents": 1250, "currency": "USD"}


def check(handler: Handler) -> str:
    try:
        total = old_client(handler("o-7"))
    except (KeyError, ValueError):
        return "FAIL: old client cannot read the response"
    if total != 1250:
        return "FAIL: price changed for the same stored order"
    return "PASS"


def main() -> None:
    candidates: list[tuple[str, Handler]] = [
        ("renamed", renamed),
        ("wrong_units", wrong_units),
        ("compatible", compatible),
    ]
    for name, handler in candidates:
        print(f"{name}: {check(handler)}")


if __name__ == "__main__":
    main()
