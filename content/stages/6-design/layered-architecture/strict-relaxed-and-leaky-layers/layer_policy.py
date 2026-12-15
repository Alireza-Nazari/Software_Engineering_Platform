"""Demonstrate direct cross-layer calls under two layering policies."""

LAYERS = ("presentation", "use_cases", "storage")


def allowed(source: str, target: str, *, relaxed: bool) -> bool:
    if source not in LAYERS or target not in LAYERS:
        return False
    distance = LAYERS.index(target) - LAYERS.index(source)
    return distance > 0 if relaxed else distance == 1


def main() -> None:
    edges = [
        ("presentation", "use_cases"),
        ("presentation", "storage"),
        ("storage", "presentation"),
    ]
    for source, target in edges:
        strict = allowed(source, target, relaxed=False)
        relaxed = allowed(source, target, relaxed=True)
        print(f"{source} -> {target}: strict={strict}, relaxed={relaxed}")


if __name__ == "__main__":
    main()
