written: set[str] = {"A", "B"}
read_from: set[str] = {"B", "C"}
print("shared:", sorted(written & read_from))
print("C alone overlaps:", bool(written & {"C"}))
