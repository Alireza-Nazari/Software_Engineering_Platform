from dataclasses import dataclass

@dataclass(frozen=True)
class Line:
    name: str
    unit_cents: int
    quantity: int
    active: bool = True

    def total_cents(self) -> int:
        return self.unit_cents * self.quantity

def before_report(lines: list[Line], audit: list[str]) -> tuple[int, list[str]]:
    total = 0
    names: list[str] = []
    for line in lines:
        if line.active:
            total += line.unit_cents * line.quantity
            names.append(line.name)
    unused_subtotal = total
    audit.append("report-created")
    return total, names
    return -1, ["legacy"]

def report(lines: list[Line], audit: list[str]) -> tuple[int, list[str]]:
    total = sum(line.total_cents() for line in lines if line.active)
    names = [line.name for line in lines if line.active]
    audit.append("report-created")
    return total, names

def check_examples() -> None:
    cases = [
        [],
        [Line("pen", 300, 2)],
        [Line("hidden", 900, 1, False)],
        [Line("pen", 300, 1), Line("pen", 500, 1)],
        [Line("free", 0, 1), Line("zero", 700, 0)],
    ]
    for lines in cases:
        before_audit: list[str] = []
        after_audit: list[str] = []
        snapshot = list(lines)
        expected = before_report(lines, before_audit)
        assert report(lines, after_audit) == expected
        assert before_audit == after_audit == ["report-created"]
        assert lines == snapshot
    print(f"{len(cases)} equivalence cases passed")

check_examples()
events: list[str] = []
print(report([Line("pen", 300, 2), Line("sample", 0, 1)], events))
print(events)
