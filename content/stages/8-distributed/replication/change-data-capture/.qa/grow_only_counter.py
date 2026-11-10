def merge(left: dict[str, int], right: dict[str, int]) -> dict[str, int]:
    keys = left.keys() | right.keys()
    return {key: max(left.get(key, 0), right.get(key, 0)) for key in sorted(keys)}

a = {"A": 2, "B": 0}
b = {"A": 0, "B": 3}
combined = merge(a, b)
print(combined, "total:", sum(combined.values()))
print("reverse order:", merge(b, a) == combined)
print("repeat delivery:", merge(combined, b) == combined)
