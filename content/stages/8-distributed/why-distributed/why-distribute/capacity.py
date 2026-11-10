"""Deterministic capacity planning model for the why-distribute lesson."""


def required_nodes(demand: int, safe_capacity: int, failed_nodes: int = 0) -> int:
    if demand < 0 or safe_capacity <= 0 or failed_nodes < 0:
        raise ValueError("invalid capacity inputs")
    if demand == 0:
        return 0
    serving = (demand + safe_capacity - 1) // safe_capacity
    return serving + failed_nodes


if __name__ == "__main__":
    print("normal:", required_nodes(240, 100))
    print("one failure:", required_nodes(240, 100, 1))
