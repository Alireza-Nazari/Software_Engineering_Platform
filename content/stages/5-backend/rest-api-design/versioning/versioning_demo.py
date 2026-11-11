import json

def render_order(version: str, order_id: int, cents: int) -> dict[str, object]:
    if version == "1":
        return {"id": order_id, "total_cents": cents}
    if version == "2":
        amount = f"{cents // 100}.{cents % 100:02d}"
        return {"id": order_id,
                "total": {"amount": amount, "currency": "USD"}}
    raise ValueError("unsupported version")

def handle(headers: list[tuple[str, str]]) -> tuple[int, dict[str, object]]:
    values = [value.strip() for name, value in headers
              if name.lower() == "api-version"]
    if len(values) != 1 or values[0] not in {"1", "2"}:
        return 400, {"error": "send one supported API-Version"}
    return 200, render_order(values[0], order_id=42, cents=1299)

if __name__ == "__main__":
    for version in ("1", "2", "99"):
        status, body = handle([("API-Version", version)])
        print(version, status, json.dumps(body, sort_keys=True))
