"""Check this lesson's four flat modules without importing them."""

import ast
from graphlib import TopologicalSorter
from pathlib import Path


def local_dependencies(root: Path) -> dict[str, set[str]]:
    names = {"app", "orders", "receipt_text", "contracts"}
    graph: dict[str, set[str]] = {}
    for name in sorted(names):
        tree = ast.parse((root / f"{name}.py").read_text(encoding="utf-8"))
        imports: set[str] = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                imports.update(alias.name.split(".")[0] for alias in node.names)
            elif isinstance(node, ast.ImportFrom) and node.level == 0 and node.module:
                imports.add(node.module.split(".")[0])
        graph[name] = imports & names
    return graph


def check(root: Path) -> None:
    graph = local_dependencies(root)
    tuple(TopologicalSorter(graph).static_order())
    allowed = {
        "app": {"orders", "receipt_text"},
        "orders": {"contracts"},
        "receipt_text": {"contracts"},
        "contracts": set(),
    }
    for name, dependencies in graph.items():
        unexpected = dependencies - allowed[name]
        if unexpected:
            raise ValueError(f"{name} has forbidden imports: {sorted(unexpected)}")
    print("4 modules: acyclic; boundaries OK")


if __name__ == "__main__":
    check(Path(__file__).resolve().parent)
