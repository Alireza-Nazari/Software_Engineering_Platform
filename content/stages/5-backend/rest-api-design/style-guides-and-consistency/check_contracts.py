import json
import sys

REQUIRED = {"items", "next_cursor"}


def lint(inventory: list[dict]) -> list[str]:
    """Return one diagnostic per violation. Each line starts with the endpoint path."""
    problems: list[str] = []
    for endpoint in inventory:
        path = endpoint["path"]
        for field in sorted(REQUIRED - set(endpoint["fields"])):
            problems.append(f"{path}: FIELD-01 missing {field}")
        if endpoint["id_type"] != "string":
            problems.append(f"{path}: ID-01 use string identifiers")
    return problems


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print("usage: check_contracts.py inventory.json", file=sys.stderr)
        return 2
    with open(argv[1], encoding="utf-8") as handle:
        inventory = json.load(handle)
    problems = lint(inventory)
    for problem in problems:
        print(problem)
    print(f"{len(problems)} violation(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
