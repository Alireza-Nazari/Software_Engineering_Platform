from dataclasses import dataclass

@dataclass(frozen=True)
class Endpoint:
    path: str
    fields: frozenset[str]
    id_type: str

def lint(endpoints: list[Endpoint]) -> list[str]:
    required = {"items", "next_cursor"}
    problems: list[str] = []
    for endpoint in endpoints:
        for field in sorted(required - endpoint.fields):
            problems.append(f"{endpoint.path}: FIELD-01 missing {field}")
        if endpoint.id_type != "string":
            problems.append(f"{endpoint.path}: ID-01 use string identifiers")
    return problems

def main() -> int:
    proposed = [
        Endpoint("/orders", frozenset({"items", "next_cursor"}), "string"),
        Endpoint("/customers", frozenset({"results", "next_cursor"}), "integer"),
    ]
    for problem in lint(proposed):
        print(problem)

    corrected = [
        Endpoint("/orders", frozenset({"items", "next_cursor"}), "string"),
        Endpoint("/customers", frozenset({"items", "next_cursor"}), "string"),
    ]
    remaining = lint(corrected)
    print("after review:", len(remaining), "violations")
    return int(bool(remaining))

if __name__ == "__main__":
    raise SystemExit(main())
