def enrich_buggy(order: dict[str, int]) -> dict[str, int]:
    result = order  # BUG: the result and input are the same dict.
    base = order["quantity"] * order["unit_cents"]
    result["total_cents"] = base + (400 if base < 3000 else 0)
    return result

source = {"quantity": 2, "unit_cents": 1200}
snapshot = enrich_buggy(source)
source["quantity"] = 3
print(snapshot is source)
print(snapshot["quantity"], snapshot["total_cents"])

def enrich_fixed(order: dict[str, int]) -> dict[str, int]:
    base = order["quantity"] * order["unit_cents"]
    return {**order, "total_cents": base + (400 if base < 3000 else 0)}

source = {"quantity": 2, "unit_cents": 1200}
snapshot = enrich_fixed(source)
source["quantity"] = 3
print(snapshot["quantity"], snapshot["total_cents"])
print(enrich_fixed(source)["total_cents"])
