"""Check whether shop.pricing can reach shop.api in a pydeps JSON export."""

import argparse
import json
from pathlib import Path
from typing import TypedDict


class ModuleRecord(TypedDict, total=False):
    imports: list[str]


def find_path(
    imports: dict[str, set[str]], source: str, target: str
) -> list[str]:
    """Return a dependency path, or an empty list when none is found."""
    parents: dict[str, str | None] = {source: None}
    pending = [source]
    while pending:
        current = pending.pop()
        if current == target:
            path: list[str] = []
            cursor: str | None = current
            while cursor is not None:
                path.append(cursor)
                cursor = parents[cursor]
            return list(reversed(path))
        for dependency in sorted(imports.get(current, set())):
            if dependency not in parents:
                parents[dependency] = current
                pending.append(dependency)
    return []


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    args = parser.parse_args()
    # This input is the trusted export from the pinned analyzer in the lab.
    records: dict[str, ModuleRecord] = json.loads(
        args.export.read_text(encoding="utf-8")
    )
    imports = {name: set(record.get("imports", [])) for name, record in records.items()}
    path = find_path(imports, "shop.pricing", "shop.api")
    if path:
        print("FAIL:", " -> ".join(path))
        return 1
    print("PASS: no pricing-to-API path in this export")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
