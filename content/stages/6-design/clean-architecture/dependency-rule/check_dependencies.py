"""A deliberately small direct-import check for this flat example."""
import ast
from pathlib import Path


ALLOWED: dict[str, set[str]] = {
    "core": {"abc", "dataclasses", "typing"},
    "adapters": {"core", "sqlite3"},
    "demo": {"core", "adapters", "sqlite3"},
}


def imported_modules(source: str) -> set[str]:
    found: set[str] = set()
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Import):
            found.update(alias.name.split(".")[0] for alias in node.names)
        elif isinstance(node, ast.ImportFrom):
            found.add("<relative>" if node.level else (node.module or "").split(".")[0])
    return found


def violations(source: str, allowed: set[str]) -> list[str]:
    return sorted(imported_modules(source) - allowed)


def main() -> None:
    root = Path(__file__).resolve().parent
    failures: list[str] = []
    for module, allowed in ALLOWED.items():
        source = (root / f"{module}.py").read_text(encoding="utf-8")
        failures.extend(f"{module} -> {name}" for name in violations(source, allowed))
    if failures:
        raise SystemExit("Forbidden imports: " + ", ".join(failures))
    print("Import boundaries: OK")
    bad_source = "from adapters import SqliteStore\n"
    print("Rejected example:", ", ".join(violations(bad_source, ALLOWED["core"])))


if __name__ == "__main__":
    main()
