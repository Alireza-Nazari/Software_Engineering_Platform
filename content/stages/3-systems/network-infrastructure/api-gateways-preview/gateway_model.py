def orders_service(caller: str) -> int:
    owner_of_order_7 = "alice"
    return 200 if caller == owner_of_order_7 else 403

def request(caller: str | None, remaining: int) -> tuple[int, str]:
    if caller is None:
        return 401, "gateway"
    if remaining <= 0:
        return 429, "gateway"
    return orders_service(caller), "service"

assert request("bob", 2) == (403, "service")
assert request("alice", 2) == (200, "service")

cases: list[tuple[str | None, int]] = [(None, 2), ("alice", 0), ("bob", 2), ("alice", 2)]
for caller, remaining in cases:
    status, source = request(caller, remaining)
    print(f"status={status} source={source}")
