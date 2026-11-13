import ast
import sys
from pathlib import Path

EFFECT = "unchecked_write"
ALLOWED = {"edit_document"}  # the only function allowed to call the raw write


def offenders(source: str) -> list[tuple[str, int]]:
    found: list[tuple[str, int]] = []
    for func in ast.walk(ast.parse(source)):
        if not isinstance(func, ast.FunctionDef) or func.name in ALLOWED:
            continue
        for node in ast.walk(func):
            if (
                isinstance(node, ast.Call)
                and isinstance(node.func, ast.Name)
                and node.func.id == EFFECT
            ):
                found.append((func.name, node.lineno))
    return found


if __name__ == "__main__":
    path = Path(sys.argv[1])
    for name, line in offenders(path.read_text()):
        print(f"{path.name}:{line}: {name} calls {EFFECT} directly")
