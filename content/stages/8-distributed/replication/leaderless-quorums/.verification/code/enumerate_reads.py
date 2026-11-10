from itertools import combinations

replicas: tuple[str, str, str] = ("A", "B", "C")
written: set[str] = {"A", "B"}
for readers in combinations(replicas, 2):
    shared = written.intersection(readers)
    print("".join(readers), "shares", "".join(sorted(shared)))
print("equality counterexample:", bool({"A", "B"} & {"C", "D"}))
